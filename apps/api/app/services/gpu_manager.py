"""
GPU Worker Manager & Provider Adapters.
Supports:
- MockGPUAdapter (local Apple Silicon M1 / CPU development)
- RunPodPodAdapter (RunPod Pod-based GPU provisioning for ACE-Step, RVC, Demucs)

Note on RunPod Pod vs Serverless:
ACE-Step, RVC (with custom .pth + .index voice weights), and Demucs require persistent
multi-GB model weights, FFmpeg, and stateful Python CUDA environments. Standard RunPod
Serverless cold-starts are suboptimal for multi-model audio pipelines without custom
network-volume baking. Therefore, this platform uses a Pod-based RunPod adapter with
health checks, startup timeout, idle auto-shutdown, spending limits, and max concurrency.
"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, Optional

import httpx

from app.core.config import Settings, get_settings


SUPPORTED_GPU_PROVIDERS = frozenset({
    # 1. Local & Free Notebooks / Tunnels
    "local_mac_mps",
    "self_hosted",
    "direct_tunnel",
    "google_colab",
    "colab",
    "kaggle_gpu",
    "kaggle",
    "lightning_ai",
    "huggingface_spaces",
    # 2. Affordable GPU Clouds & Marketplaces
    "vast_ai",
    "runpod",
    "runpod_pod",
    "modal",
    "salad",
    "io_net",
    "akash",
    "tensordock",
    "paperspace",
    "vultr",
    "linode",
    "datacrunch",
    "latitude",
    # 3. Enterprise & Dedicated GPU Clouds
    "lambda_labs",
    "coreweave",
    "crusoe",
    "nebius",
    "scaleway",
    "ovhcloud",
    "together_ai",
    "replicate",
    "fal_ai",
    # 4. Hyperscalers & Custom
    "aws_ec2",
    "gcp_gce",
    "azure_gpu",
    "oracle_oci",
    "ibm_cloud",
    "alibaba_cloud",
    "tencent_cloud",
    "custom",
})

# All direct HTTP / self-managed / non-Vast.ai / non-RunPod providers route directly to GPU_WORKER_URL
# and NEVER call cloud.vast.ai or api.runpod.io provisioning APIs.
DIRECT_TUNNEL_PROVIDERS = SUPPORTED_GPU_PROVIDERS - frozenset({"vast_ai", "runpod", "runpod_pod"})


def is_direct_tunnel_target(provider: Optional[str], worker_url: Optional[str]) -> bool:
    normalized = (provider or "").strip().lower()
    url = (worker_url or "").strip().lower()
    if normalized in DIRECT_TUNNEL_PROVIDERS:
        return True
    if "trycloudflare.com" in url or "ngrok" in url:
        return True
    return False


@dataclass
class GPUWorkerStatus:
    provider: str
    online: bool
    pod_id: Optional[str] = None
    worker_url: Optional[str] = None
    active_jobs: int = 0
    max_concurrent_jobs: int = 2
    daily_spend_usd: float = 0.0
    daily_spend_limit_usd: float = 25.0
    details: Dict[str, Any] = field(default_factory=dict)


class GPUProviderAdapter(ABC):
    @abstractmethod
    def health_check(self, lightweight: bool = False) -> GPUWorkerStatus:
        raise NotImplementedError

    @abstractmethod
    def ensure_worker_ready(self) -> GPUWorkerStatus:
        raise NotImplementedError

    @abstractmethod
    def shutdown_if_idle(self, idle_seconds: int) -> bool:
        raise NotImplementedError


class MockGPUAdapter(GPUProviderAdapter):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.last_activity_ts = time.time()

    def health_check(self, lightweight: bool = False) -> GPUWorkerStatus:
        return GPUWorkerStatus(
            provider="mock",
            online=True,
            pod_id="local-mock-worker",
            worker_url="local://mock",
            active_jobs=0,
            max_concurrent_jobs=self.settings.GPU_MAX_CONCURRENT_JOBS,
            daily_spend_usd=0.0,
            daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
            details={"mode": "mock", "hardware": "CPU / Apple Silicon dev fallback"},
        )

    def ensure_worker_ready(self) -> GPUWorkerStatus:
        self.last_activity_ts = time.time()
        return self.health_check()

    def shutdown_if_idle(self, idle_seconds: int) -> bool:
        return False


class RunPodPodAdapter(GPUProviderAdapter):
    """RunPod GraphQL Pod-based GPU worker lifecycle manager."""

    RUNPOD_GRAPHQL_URL = "https://api.runpod.io/graphql"

    def __init__(self, settings: Settings, runtime_override: Optional[Dict[str, Any]] = None) -> None:
        self.settings = settings
        self._rt = runtime_override or {}
        self._provider_name: str = str(self._rt.get("provider") or settings.GPU_PROVIDER or "runpod_pod").strip().lower()
        self._daily_spend_usd: float = 0.0
        self._last_activity_ts: float = time.time()
        self._active_pod_id: Optional[str] = None

    def _effective_url(self) -> str:
        return str(self._rt.get("worker_url") or self.settings.effective_gpu_worker_url or "").strip()

    def _is_direct_tunnel(self) -> bool:
        return is_direct_tunnel_target(self._provider_name, self._effective_url())

    def _is_vast_provider(self) -> bool:
        if self._is_direct_tunnel():
            return False
        return self._provider_name == "vast_ai"

    def _effective_api_key(self) -> str:
        return str(self._rt.get("api_key") or self.settings.RUNPOD_API_KEY or "").strip()

    def _effective_vast_api_key(self) -> str:
        vault_key = self._rt.get("api_key") if self._rt.get("source") == "dashboard" and self._provider_name == "vast_ai" else ""
        return str(self._rt.get("vast_api_key") or vault_key or self.settings.VAST_API_KEY or "").strip()

    def _effective_vast_instance_id(self) -> str:
        vault_id = self._rt.get("pod_template_id") if self._rt.get("source") == "dashboard" and self._provider_name == "vast_ai" else ""
        return str(self._rt.get("vast_instance_id") or vault_id or self.settings.VAST_INSTANCE_ID or "").strip()

    def _vast_headers(self) -> Dict[str, str]:
        return {"Authorization": f"Bearer {self._effective_vast_api_key()}", "Content-Type": "application/json"}

    def _touch_activity_ts(self) -> None:
        now = time.time()
        self._last_activity_ts = now
        try:
            import redis
            r = redis.Redis.from_url(self.settings.REDIS_URL, socket_connect_timeout=1.5)
            r.set("musickh:gpu:last_activity_ts", str(now))
        except Exception:
            pass

    def _get_last_activity_ts(self) -> float:
        try:
            import redis
            r = redis.Redis.from_url(self.settings.REDIS_URL, socket_connect_timeout=1.5)
            val = r.get("musickh:gpu:last_activity_ts")
            if val:
                return float(val)
        except Exception:
            pass
        return self._last_activity_ts

    def _resolve_vast_worker_url(self) -> str:
        if not self._is_vast_provider():
            return self._effective_url()
        api_key = self._effective_vast_api_key()
        inst_id = self._effective_vast_instance_id()
        if not api_key or not inst_id or not inst_id.isdigit():
            return self._effective_url()
        try:
            with httpx.Client(timeout=httpx.Timeout(connect=2.0, read=5.0, write=5.0, pool=2.0)) as client:
                resp = client.get(f"https://console.vast.ai/api/v0/instances/{inst_id}/", headers=self._vast_headers())
                resp.raise_for_status()
                inst = resp.json().get("instances") or {}
                ip = (inst.get("public_ipaddr") or "").strip()
                ports = inst.get("ports") or {}
                mapped = (ports.get("10100/tcp") or [{}])[0].get("HostPort")
                if ip and mapped:
                    return f"http://{ip}:{mapped}"
        except Exception:
            pass
        return self._effective_url()

    def _effective_template_id(self) -> str:
        return str(self._rt.get("pod_template_id") or self.settings.RUNPOD_POD_TEMPLATE_ID or "").strip()

    def _effective_gpu_type(self) -> str:
        return str(self._rt.get("gpu_type_id") or self.settings.RUNPOD_GPU_TYPE_ID or "NVIDIA GeForce RTX 4090").strip()

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self._effective_api_key()}",
            "Content-Type": "application/json",
        }

    def check_spending_limit(self) -> None:
        if self._daily_spend_usd >= self.settings.GPU_DAILY_SPEND_LIMIT_USD:
            raise RuntimeError(
                f"GPU daily spending limit (${self.settings.GPU_DAILY_SPEND_LIMIT_USD:.2f}) reached."
            )

    _READINESS_CACHE_TTL_SECONDS = 15.0
    _readiness_cache: Dict[str, tuple[float, GPUWorkerStatus]] = {}

    def health_check(self, lightweight: bool = False) -> GPUWorkerStatus:
        worker_url = self._effective_url()
        if (
            not lightweight
            and self._is_vast_provider()
            and self._effective_vast_api_key()
            and self._effective_vast_instance_id()
        ):
            live_url = self._resolve_vast_worker_url()
            if live_url:
                worker_url = live_url
        if not worker_url:
            return GPUWorkerStatus(
                provider=self._provider_name,
                online=False,
                daily_spend_usd=self._daily_spend_usd,
                daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                details={"error": "GPU worker URL not configured"},
            )
        cache_key = f"{self._provider_name}:{worker_url}"
        if lightweight:
            cached = self._readiness_cache.get(cache_key)
            if cached and (time.monotonic() - cached[0]) < self._READINESS_CACHE_TTL_SECONDS:
                return cached[1]

        probe_timeout = (
            httpx.Timeout(connect=1.5, read=2.0, write=2.0, pool=2.0)
            if lightweight
            else httpx.Timeout(connect=2.0, read=12.0, write=12.0, pool=2.0)
        )
        try:
            with httpx.Client(timeout=probe_timeout) as client:
                base_url = worker_url.rstrip("/")
                health_resp = client.get(f"{base_url}/health")
                if lightweight:
                    if health_resp.status_code == 200:
                        health_data = health_resp.json()
                        is_ok = str(health_data.get("status", "")).lower() == "ok"
                        details: Dict[str, Any] = {"health": health_data}
                        if is_ok:
                            try:
                                ready_resp = client.get(f"{base_url}/ready")
                                if ready_resp.status_code == 200:
                                    ready_data = ready_resp.json()
                                    details["ready"] = ready_data
                                    details["models_ready"] = ready_data.get("ready") is True
                            except Exception:
                                pass
                        result = GPUWorkerStatus(
                            provider=self._provider_name,
                            online=is_ok,
                            pod_id=self._active_pod_id or health_data.get("pod_id"),
                            worker_url=worker_url,
                            active_jobs=int(health_data.get("active_jobs", 0) or 0),
                            max_concurrent_jobs=self.settings.GPU_MAX_CONCURRENT_JOBS,
                            daily_spend_usd=self._daily_spend_usd,
                            daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                            details=details,
                        )
                    else:
                        result = GPUWorkerStatus(
                            provider=self._provider_name,
                            online=False,
                            worker_url=worker_url,
                            daily_spend_usd=self._daily_spend_usd,
                            daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                            details={"error": "GPU worker health probe failed", "health_status": health_resp.status_code},
                        )
                    self._readiness_cache[cache_key] = (time.monotonic(), result)
                    return result

                ready_resp = client.get(f"{base_url}/ready")
                if health_resp.status_code == 200 and ready_resp.status_code == 200:
                    health_data = health_resp.json()
                    ready_data = ready_resp.json()
                    # A liveness response alone is insufficient for real AI jobs.
                    # The worker is online only when its model/GPU readiness probe passes.
                    model_ready = ready_data.get("ready") is True
                    return GPUWorkerStatus(
                        provider=self._provider_name,
                        online=model_ready,
                        pod_id=self._active_pod_id or health_data.get("pod_id"),
                        worker_url=worker_url,
                        active_jobs=int(health_data.get("active_jobs", 0)),
                        max_concurrent_jobs=self.settings.GPU_MAX_CONCURRENT_JOBS,
                        daily_spend_usd=self._daily_spend_usd,
                        daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                        details={
                            "health": health_data,
                            "ready": ready_data,
                            "models_ready": model_ready,
                        },
                    )
                return GPUWorkerStatus(
                    provider=self._provider_name,
                    online=False,
                    worker_url=worker_url,
                    daily_spend_usd=self._daily_spend_usd,
                    daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                    details={
                        "error": "GPU worker health/readiness probe failed",
                        "health_status": health_resp.status_code,
                        "ready_status": ready_resp.status_code,
                    },
                )
        except Exception as exc:
            result = GPUWorkerStatus(
                provider=self._provider_name,
                online=False,
                pod_id=self._active_pod_id,
                worker_url=worker_url,
                daily_spend_usd=self._daily_spend_usd,
                daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                details={"error": type(exc).__name__, "detail": str(exc)},
            )
            if lightweight:
                self._readiness_cache[cache_key] = (time.monotonic(), result)
            return result

    def ensure_worker_ready(self) -> GPUWorkerStatus:
        self.check_spending_limit()
        if self._is_direct_tunnel():
            # Direct HTTP tunnel workers (Google Colab, Kaggle GPU, Cloudflare Quick/Named Tunnel)
            # are externally managed — verify GET /health + GET /ready directly so model readiness
            # flags (ace_step_ready, rvc_ready, demucs_ready, bs_roformer_ready) are populated,
            # and NEVER call Vast.ai or RunPod management APIs.
            status = self.health_check(lightweight=False)
            if not status.online and self._effective_url():
                for _ in range(2):
                    time.sleep(2)
                    self._readiness_cache.pop(f"{self._provider_name}:{self._effective_url()}", None)
                    status = self.health_check(lightweight=False)
                    if status.online:
                        break
            if status.online:
                if status.active_jobs >= self.settings.GPU_MAX_CONCURRENT_JOBS:
                    raise RuntimeError("GPU worker is at maximum concurrent job capacity.")
                self._touch_activity_ts()
                return status
            raise RuntimeError(
                f"Direct tunnel GPU worker ({status.worker_url or 'unconfigured'}) is offline or not ready: {status.details}"
            )

        status = self.health_check()
        if not status.online and self._effective_url():
            for _ in range(2):
                time.sleep(2)
                status = self.health_check()
                if status.online:
                    break
        if status.online:
            if status.active_jobs >= self.settings.GPU_MAX_CONCURRENT_JOBS:
                raise RuntimeError("GPU worker is at maximum concurrent job capacity.")
            self._touch_activity_ts()
            return status

        if self._is_vast_provider():
            vast_key = self._effective_vast_api_key()
            vast_id = self._effective_vast_instance_id()
            if not vast_key or not vast_id or not vast_id.isdigit():
                raise RuntimeError(
                    "Vast.ai GPU worker is offline or not ready. Start your Vast.ai instance and verify the URL in Admin > Integrations."
                )
            with httpx.Client(timeout=20.0) as client:
                resp = client.put(
                    f"https://console.vast.ai/api/v0/instances/{vast_id}/",
                    headers=self._vast_headers(),
                    json={"state": "running"},
                )
                resp.raise_for_status()
            deadline = time.time() + self.settings.GPU_STARTUP_TIMEOUT_SECONDS
            while time.time() < deadline:
                st = self.health_check()
                if st.online:
                    self._touch_activity_ts()
                    return st
                time.sleep(5)
            raise TimeoutError("Vast.ai GPU worker failed to become ready before startup timeout.")

        if not self._effective_api_key() or not self._effective_template_id():
            if self._effective_url():
                raise RuntimeError(
                    f"GPU worker ({status.worker_url}) is offline or not ready: {status.details}"
                )
            raise RuntimeError("RunPod API key or Pod template ID is not configured.")

        # Provision on-demand Pod via RunPod GraphQL API
        mutation = """
        mutation podFindAndDeployOnDemand($input: PodFindAndDeployOnDemandInput!) {
          podFindAndDeployOnDemand(input: $input) {
            id
            desiredStatus
          }
        }
        """
        variables = {
            "input": {
                "cloudType": "SECURE",
                "gpuCount": 1,
                "volumeInGb": 60,
                "containerDiskInGb": 30,
                "gpuTypeId": self.settings.RUNPOD_GPU_TYPE_ID,
                "name": "kh-music-ai-voice-gpu-worker",
                "templateId": self.settings.RUNPOD_POD_TEMPLATE_ID,
            }
        }
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                self.RUNPOD_GRAPHQL_URL,
                headers=self._headers(),
                json={"query": mutation, "variables": variables},
            )
            resp.raise_for_status()
            payload = resp.json()
            pod_data = (payload.get("data") or {}).get("podFindAndDeployOnDemand") or {}
            self._active_pod_id = pod_data.get("id")

        # Poll for health up to GPU_STARTUP_TIMEOUT_SECONDS
        deadline = time.time() + self.settings.GPU_STARTUP_TIMEOUT_SECONDS
        while time.time() < deadline:
            st = self.health_check()
            if st.online:
                self._last_activity_ts = time.time()
                return st
            time.sleep(5)
        raise TimeoutError("RunPod GPU worker failed to become healthy before startup timeout.")

    def shutdown_if_idle(self, idle_seconds: Optional[int] = None) -> bool:
        if self._is_direct_tunnel():
            return False
        limit = idle_seconds or self.settings.GPU_IDLE_SHUTDOWN_SECONDS
        last_ts = self._get_last_activity_ts()
        if (time.time() - last_ts) < limit:
            return False
        if self._is_vast_provider():
            vast_key = self._effective_vast_api_key()
            vast_id = self._effective_vast_instance_id()
            if not vast_key or not vast_id or not vast_id.isdigit():
                return False
            st = self.health_check()
            if not st.online or st.active_jobs > 0:
                return False
            with httpx.Client(timeout=15.0) as client:
                resp = client.put(
                    f"https://console.vast.ai/api/v0/instances/{vast_id}/",
                    headers=self._vast_headers(),
                    json={"state": "stopped"},
                )
                resp.raise_for_status()
            return True
        if not self._active_pod_id or not self.settings.RUNPOD_API_KEY:
            return False
        mutation = """
        mutation podTerminate($input: PodTerminateInput!) {
          podTerminate(input: $input)
        }
        """
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                self.RUNPOD_GRAPHQL_URL,
                headers=self._headers(),
                json={"query": mutation, "variables": {"input": {"podId": self._active_pod_id}}},
            )
            resp.raise_for_status()
        self._active_pod_id = None
        return True


def resolve_gpu_runtime(
    settings: Optional[Settings] = None,
    db: Optional[object] = None,
) -> Dict[str, Any]:
    """Resolve active GPU worker settings (Admin Encrypted Vault takes priority over .env)."""
    cfg = settings or get_settings()
    try:
        from app.services.integrations_vault import resolve_integration_runtime_safe

        vault_gpu = resolve_integration_runtime_safe("runpod_gpu", db=db, settings=cfg)  # type: ignore[arg-type]
    except Exception:
        vault_gpu = {"configured": False, "source": "not_configured", "values": {}}

    if vault_gpu.get("source") == "dashboard" and vault_gpu.get("configured"):
        vals = vault_gpu.get("values") or {}
        worker_url = (vals.get("worker_url") or cfg.effective_gpu_worker_url or "").strip()
        raw_provider = (vals.get("provider") or "").strip().lower()
        env_provider = (cfg.GPU_PROVIDER or "").strip().lower()
        if raw_provider in DIRECT_TUNNEL_PROVIDERS:
            provider = raw_provider
        elif "trycloudflare.com" in worker_url.lower():
            provider = env_provider if env_provider in DIRECT_TUNNEL_PROVIDERS else "colab"
        elif raw_provider and raw_provider != "mock":
            provider = raw_provider
        elif env_provider and env_provider != "mock":
            provider = env_provider
        else:
            provider = "runpod_pod"
        return {
            "source": "dashboard",
            "use_remote": True,
            "provider": provider,
            "worker_url": worker_url,
            "shared_secret": (vals.get("shared_secret") or cfg.GPU_WORKER_SHARED_SECRET or "").strip(),
            "api_key": (vals.get("api_key") or cfg.RUNPOD_API_KEY or "").strip(),
            "pod_template_id": (vals.get("pod_template_id") or cfg.RUNPOD_POD_TEMPLATE_ID or "").strip(),
            "gpu_type_id": (vals.get("gpu_type_id") or cfg.RUNPOD_GPU_TYPE_ID or "NVIDIA GeForce RTX 4090").strip(),
        }

    env_provider = (cfg.GPU_PROVIDER or "").strip().lower()
    worker_url = (cfg.effective_gpu_worker_url or "").strip()
    use_remote = bool(env_provider and env_provider != "mock") and not cfg.AI_MOCK_MODE
    if not use_remote:
        effective_provider = "mock"
    elif env_provider in DIRECT_TUNNEL_PROVIDERS:
        effective_provider = env_provider
    elif "trycloudflare.com" in worker_url.lower():
        effective_provider = "colab"
    else:
        effective_provider = env_provider
    return {
        "source": "env" if use_remote else "mock",
        "use_remote": use_remote,
        "provider": effective_provider,
        "worker_url": worker_url,
        "shared_secret": (cfg.GPU_WORKER_SHARED_SECRET or "").strip(),
        "api_key": (cfg.RUNPOD_API_KEY or "").strip(),
        "pod_template_id": (cfg.RUNPOD_POD_TEMPLATE_ID or "").strip(),
        "gpu_type_id": (cfg.RUNPOD_GPU_TYPE_ID or "NVIDIA GeForce RTX 4090").strip(),
    }


def get_gpu_manager(settings: Optional[Settings] = None, db: Optional[object] = None) -> GPUProviderAdapter:
    cfg = settings or get_settings()
    rt = resolve_gpu_runtime(cfg, db=db)
    if rt["use_remote"] and (rt["worker_url"] or (rt["provider"] == "vast_ai" and cfg.VAST_API_KEY and cfg.VAST_INSTANCE_ID)):
        return RunPodPodAdapter(cfg, runtime_override=rt)
    return MockGPUAdapter(cfg)
