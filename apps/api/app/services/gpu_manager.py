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
    def health_check(self) -> GPUWorkerStatus:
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

    def health_check(self) -> GPUWorkerStatus:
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
        self._provider_name: str = str(self._rt.get("provider") or settings.GPU_PROVIDER or "runpod_pod")
        self._daily_spend_usd: float = 0.0
        self._last_activity_ts: float = time.time()
        self._active_pod_id: Optional[str] = None

    def _effective_url(self) -> str:
        return str(self._rt.get("worker_url") or self.settings.effective_gpu_worker_url or "").strip()

    def _effective_api_key(self) -> str:
        return str(self._rt.get("api_key") or self.settings.RUNPOD_API_KEY or "").strip()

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

    def health_check(self) -> GPUWorkerStatus:
        worker_url = self._effective_url()
        if not worker_url:
            return GPUWorkerStatus(
                provider=self._provider_name,
                online=False,
                daily_spend_usd=self._daily_spend_usd,
                daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                details={"error": "GPU worker URL not configured"},
            )
        try:
            with httpx.Client(timeout=5.0) as client:
                base_url = worker_url.rstrip("/")
                health_resp = client.get(f"{base_url}/health")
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
            return GPUWorkerStatus(
                provider=self._provider_name,
                online=False,
                pod_id=self._active_pod_id,
                worker_url=worker_url,
                daily_spend_usd=self._daily_spend_usd,
                daily_spend_limit_usd=self.settings.GPU_DAILY_SPEND_LIMIT_USD,
                details={"error": type(exc).__name__},
            )
        return GPUWorkerStatus(provider=self._provider_name, online=False)

    def ensure_worker_ready(self) -> GPUWorkerStatus:
        self.check_spending_limit()
        status = self.health_check()
        if status.online:
            if status.active_jobs >= self.settings.GPU_MAX_CONCURRENT_JOBS:
                raise RuntimeError("GPU worker is at maximum concurrent job capacity.")
            self._last_activity_ts = time.time()
            return status

        if self._provider_name == "vast_ai":
            raise RuntimeError(
                "Vast.ai GPU worker is offline or not ready. Start your Vast.ai instance and verify the URL in Admin > Integrations."
            )

        if not self._effective_api_key() or not self._effective_template_id():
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
        limit = idle_seconds or self.settings.GPU_IDLE_SHUTDOWN_SECONDS
        if not self._active_pod_id or not self.settings.RUNPOD_API_KEY:
            return False
        if (time.time() - self._last_activity_ts) < limit:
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
        raw_provider = (vals.get("provider") or "").strip().lower()
        provider = raw_provider if raw_provider in ("runpod_pod", "vast_ai") else "vast_ai"
        return {
            "source": "dashboard",
            "use_remote": True,
            "provider": provider,
            "worker_url": (vals.get("worker_url") or "").strip(),
            "shared_secret": (vals.get("shared_secret") or cfg.GPU_WORKER_SHARED_SECRET or "").strip(),
            "api_key": (vals.get("api_key") or cfg.RUNPOD_API_KEY or "").strip(),
            "pod_template_id": (vals.get("pod_template_id") or cfg.RUNPOD_POD_TEMPLATE_ID or "").strip(),
            "gpu_type_id": (vals.get("gpu_type_id") or cfg.RUNPOD_GPU_TYPE_ID or "NVIDIA GeForce RTX 4090").strip(),
        }

    use_remote = cfg.GPU_PROVIDER in ("runpod_pod", "vast_ai") and not cfg.AI_MOCK_MODE
    return {
        "source": "env" if use_remote else "mock",
        "use_remote": use_remote,
        "provider": cfg.GPU_PROVIDER if use_remote else "mock",
        "worker_url": cfg.effective_gpu_worker_url,
        "shared_secret": (cfg.GPU_WORKER_SHARED_SECRET or "").strip(),
        "api_key": (cfg.RUNPOD_API_KEY or "").strip(),
        "pod_template_id": (cfg.RUNPOD_POD_TEMPLATE_ID or "").strip(),
        "gpu_type_id": (cfg.RUNPOD_GPU_TYPE_ID or "NVIDIA GeForce RTX 4090").strip(),
    }


def get_gpu_manager(settings: Optional[Settings] = None, db: Optional[object] = None) -> GPUProviderAdapter:
    cfg = settings or get_settings()
    rt = resolve_gpu_runtime(cfg, db=db)
    if rt["use_remote"] and rt["worker_url"]:
        return RunPodPodAdapter(cfg, runtime_override=rt)
    return MockGPUAdapter(cfg)
