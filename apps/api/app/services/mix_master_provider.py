"""Mix and mastering provider abstraction for the Customer FastAPI runtime."""

from __future__ import annotations

import json
import math
import re
import shutil
import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping


DEFAULT_PROVIDER_ID = "ffmpeg-pyloudnorm"
_BINARY_FALLBACK_DIRS = ("/opt/homebrew/bin", "/usr/local/bin", "/usr/bin")


def _resolve_ffmpeg() -> str | None:
    found = shutil.which("ffmpeg")
    if found:
        return found
    for directory in _BINARY_FALLBACK_DIRS:
        candidate = Path(directory) / "ffmpeg"
        if candidate.is_file():
            return str(candidate)
    return None


class MixMasterProviderError(RuntimeError):
    """Base error for provider selection and processing failures."""


class ProviderUnavailableError(MixMasterProviderError):
    """Raised when a configured provider is disabled or unavailable."""


class ProviderProcessingError(MixMasterProviderError):
    """Raised when a provider fails to process valid audio."""


@dataclass(frozen=True)
class ProviderHealth:
    provider_id: str
    enabled: bool
    healthy: bool
    status: str
    dependencies: Mapping[str, bool]

    def to_dict(self) -> dict[str, Any]:
        return {
            "provider_id": self.provider_id,
            "enabled": self.enabled,
            "healthy": self.healthy,
            "status": self.status,
            "dependencies": dict(self.dependencies),
        }


class MixMasterProvider(ABC):
    provider_id: str
    enabled: bool

    @abstractmethod
    def health(self) -> ProviderHealth:
        ...

    @abstractmethod
    def process(
        self,
        primary_path: Path,
        output_path: Path,
        config: Mapping[str, Any],
        secondary_path: Path | None = None,
        primary_gain: float = 1.0,
        secondary_gain: float = 1.0,
    ) -> Path:
        ...


class FFmpegPyloudnormProvider(MixMasterProvider):
    provider_id = DEFAULT_PROVIDER_ID
    enabled = True

    def health(self) -> ProviderHealth:
        ffmpeg_available = _resolve_ffmpeg() is not None
        pyloudnorm_available = _module_available("pyloudnorm")
        scipy_available = _module_available("scipy")
        healthy = ffmpeg_available and pyloudnorm_available and scipy_available
        return ProviderHealth(
            provider_id=self.provider_id,
            enabled=True,
            healthy=healthy,
            status="healthy" if healthy else "unavailable",
            dependencies={
                "ffmpeg": ffmpeg_available,
                "pyloudnorm": pyloudnorm_available,
                "scipy": scipy_available,
            },
        )

    def process(
        self,
        primary_path: Path,
        output_path: Path,
        config: Mapping[str, Any],
        secondary_path: Path | None = None,
        primary_gain: float = 1.0,
        secondary_gain: float = 1.0,
    ) -> Path:
        health = self.health()
        if not health.healthy:
            missing = [name for name, available in health.dependencies.items() if not available]
            raise ProviderUnavailableError(
                f"Mix/master provider dependencies unavailable: {', '.join(missing)}"
            )

        try:
            import pyloudnorm as pyln
            from scipy.io import wavfile
        except ImportError as exc:
            raise ProviderUnavailableError("pyloudnorm runtime is unavailable.") from exc

        mixed_wav = output_path.with_name(f"{output_path.stem}_mix.wav")
        normalized_wav = output_path.with_name(f"{output_path.stem}_normalized.wav")
        primary_48k_wav = output_path.with_name(f"{output_path.stem}_p48.wav")
        secondary_48k_wav = output_path.with_name(f"{output_path.stem}_s48.wav")
        try:
            if secondary_path is None:
                _decode_to_pcm(primary_path, mixed_wav)
            else:
                # Decode both stems to 48kHz stereo first so we can measure real LUFS
                # balance and prevent FFmpeg amix from truncating 44.1/48kHz instrumental
                # bandwidth down to a 24kHz vocal input sample rate.
                _decode_to_pcm(primary_path, primary_48k_wav)
                _decode_to_pcm(secondary_path, secondary_48k_wav)
                balanced_primary_gain = _compute_vocal_balance_gain(
                    primary_48k_wav,
                    secondary_48k_wav,
                    base_primary_gain=primary_gain,
                    base_secondary_gain=secondary_gain,
                )
                _mix_to_pcm(
                    primary_48k_wav,
                    secondary_48k_wav,
                    mixed_wav,
                    primary_gain=balanced_primary_gain,
                    secondary_gain=secondary_gain,
                    mix_preset=str(config.get("mix_preset") or "studio_warm"),
                )

            sample_rate, audio = wavfile.read(mixed_wav)
            if audio.ndim == 1:
                audio = audio[:, None]
            audio = audio.astype("float32", copy=False)
            meter = pyln.Meter(sample_rate, block_size=0.400)
            measured_lufs = meter.integrated_loudness(audio)
            if measured_lufs == float("-inf"):
                raise ProviderProcessingError("The input audio contains no measurable loudness.")

            target_lufs = float(config["target_lufs"])
            true_peak_dbtp = float(config["true_peak_dbtp"])
            mastering_enabled = bool(config.get("mastering_enabled", True))
            # Apply integrated loudness normalization only; do NOT overwrite it with
            # upward peak normalization (which previously distorted LUFS and LRA).
            # Integrated-loudness gain only. We deliberately do NOT scale the whole file down to
            # the peak ceiling here: that, followed by a second loudness boost and a fast limiter,
            # made loud/screamed passages hit the limiter continuously (rough, pumping sound).
            # The linear two-pass loudnorm in _encode_master trims gain to respect True Peak and
            # a slow-release safety limiter only catches stray inter-sample overs.
            normalized = pyln.normalize.loudness(audio, measured_lufs, target_lufs) if mastering_enabled else audio
            wavfile.write(normalized_wav, sample_rate, normalized.astype("float32"))

            _encode_master(
                normalized_wav,
                output_path,
                target_lufs=target_lufs,
                true_peak_dbtp=true_peak_dbtp,
                loudness_range_lu=float(config["loudness_range_lu"]),
                export_format=str(config["export_format"]),
                bitrate=str(config["bitrate"]),
                mastering_enabled=mastering_enabled,
            )
        except ProviderProcessingError:
            raise
        except (OSError, RuntimeError, ValueError, subprocess.TimeoutExpired) as exc:
            raise ProviderProcessingError(f"Mix/master processing failed: {exc}") from exc
        finally:
            mixed_wav.unlink(missing_ok=True)
            normalized_wav.unlink(missing_ok=True)
            primary_48k_wav.unlink(missing_ok=True)
            secondary_48k_wav.unlink(missing_ok=True)

        if not output_path.exists():
            raise ProviderProcessingError("Mix/master provider did not produce an output file.")
        return output_path


class FFmpegOnlyProvider(MixMasterProvider):
    """Optional adapter reserved for a future FFmpeg-only profile."""

    provider_id = "ffmpeg-only"
    enabled = False

    def health(self) -> ProviderHealth:
        return ProviderHealth(
            provider_id=self.provider_id,
            enabled=False,
            healthy=False,
            status="disabled",
            dependencies={"ffmpeg": _resolve_ffmpeg() is not None},
        )

    def process(
        self,
        primary_path: Path,
        output_path: Path,
        config: Mapping[str, Any],
        secondary_path: Path | None = None,
        primary_gain: float = 1.0,
        secondary_gain: float = 1.0,
    ) -> Path:
        raise ProviderUnavailableError("The ffmpeg-only provider is not enabled.")


class ExternalHTTPProvider(MixMasterProvider):
    """Optional adapter stub; no network calls or API credentials are configured."""

    provider_id = "external-http"
    enabled = False

    def health(self) -> ProviderHealth:
        return ProviderHealth(
            provider_id=self.provider_id,
            enabled=False,
            healthy=False,
            status="disabled",
            dependencies={},
        )

    def process(
        self,
        primary_path: Path,
        output_path: Path,
        config: Mapping[str, Any],
        secondary_path: Path | None = None,
        primary_gain: float = 1.0,
        secondary_gain: float = 1.0,
    ) -> Path:
        raise ProviderUnavailableError("The external HTTP provider is not enabled.")


PROVIDER_REGISTRY: Mapping[str, MixMasterProvider] = {
    DEFAULT_PROVIDER_ID: FFmpegPyloudnormProvider(),
    "ffmpeg-only": FFmpegOnlyProvider(),
    "external-http": ExternalHTTPProvider(),
}


def select_mix_master_provider(config: Mapping[str, Any]) -> MixMasterProvider:
    provider_id = str(config.get("provider_id") or DEFAULT_PROVIDER_ID)
    provider = PROVIDER_REGISTRY.get(provider_id)
    if provider is None:
        raise ProviderUnavailableError(f"Unknown mix/master provider: {provider_id}")
    if not provider.enabled or not bool(config.get("enabled", False)):
        raise ProviderUnavailableError(f"Mix/master provider '{provider_id}' is disabled.")
    return provider


def mix_master_provider_health(config: Mapping[str, Any]) -> ProviderHealth:
    provider_id = str(config.get("provider_id") or DEFAULT_PROVIDER_ID)
    provider = PROVIDER_REGISTRY.get(provider_id)
    if provider is None:
        return ProviderHealth(
            provider_id=provider_id,
            enabled=False,
            healthy=False,
            status="unknown",
            dependencies={},
        )
    health = provider.health()
    if not bool(config.get("enabled", False)):
        return ProviderHealth(
            provider_id=provider_id,
            enabled=False,
            healthy=False,
            status="disabled",
            dependencies=health.dependencies,
        )
    return health


def _module_available(module_name: str) -> bool:
    try:
        __import__(module_name)
    except ImportError:
        return False
    return True


def _run_ffmpeg(command: list[str], timeout: int = 180) -> None:
    if command and command[0] == "ffmpeg":
        resolved = _resolve_ffmpeg()
        if resolved:
            command = [resolved, *command[1:]]
    proc = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        detail = proc.stderr[-500:].strip() or "Unknown FFmpeg error"
        raise ProviderProcessingError(f"FFmpeg failed: {detail}")


def _decode_to_pcm(input_path: Path, output_path: Path) -> None:
    _run_ffmpeg(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-vn",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_f32le",
            str(output_path),
        ]
    )


def _compute_vocal_balance_gain(
    primary_wav: Path,
    secondary_wav: Path,
    *,
    base_primary_gain: float,
    base_secondary_gain: float,
) -> float:
    """Measure vocal vs instrumental LUFS and bring quiet converted vocals into the mix pocket.

    Clamped safely to [0.5x .. 2.8x] (-6 dB .. +9 dB) so silent stems are never amplified
    into noise and already-hot vocals are never pushed into distortion.
    """
    try:
        import pyloudnorm as pyln
        from scipy.io import wavfile

        sr_p, aud_p = wavfile.read(primary_wav)
        sr_s, aud_s = wavfile.read(secondary_wav)
        aud_p = aud_p.astype("float32", copy=False)
        aud_s = aud_s.astype("float32", copy=False)
        if aud_p.ndim == 1:
            aud_p = aud_p[:, None]
        if aud_s.ndim == 1:
            aud_s = aud_s[:, None]
        lufs_p = pyln.Meter(sr_p, block_size=0.400).integrated_loudness(aud_p)
        lufs_s = pyln.Meter(sr_s, block_size=0.400).integrated_loudness(aud_s)
        if not math.isfinite(lufs_p) or not math.isfinite(lufs_s):
            return base_primary_gain
        # Target vocal ~0.5 LU above instrumental. The vocal gain is static, so a larger boost
        # makes screamed/belted passages (much louder than the vocal's average) slam the limiter.
        eff_inst_lufs = lufs_s + 20.0 * math.log10(max(base_secondary_gain, 1e-3))
        eff_vox_lufs = lufs_p + 20.0 * math.log10(max(base_primary_gain, 1e-3))
        delta_db = (eff_inst_lufs + 0.5) - eff_vox_lufs
        clamped_db = max(-6.0, min(9.0, delta_db))
        return round(base_primary_gain * (10.0 ** (clamped_db / 20.0)), 3)
    except Exception:
        return base_primary_gain


def _mix_to_pcm(
    primary_path: Path,
    secondary_path: Path,
    output_path: Path,
    *,
    primary_gain: float,
    secondary_gain: float,
    mix_preset: str = "studio_warm",
) -> None:
    preset = (mix_preset or "studio_warm").strip().lower()
    if preset == "dry_raw":
        vocal_filter = (
            f"[0:a]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,"
            f"highpass=f=80:poles=2,volume={primary_gain:.3f},"
            "alimiter=limit=0.89:attack=8:release=160:level=disabled[a];"
        )
        inst_filter = (
            f"[1:a]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,"
            f"volume={secondary_gain:.3f}[b];"
        )
    else:
        # Transparent studio vocal chain:
        # - 48kHz stereo format lock BEFORE amix (preserves full 20kHz instrumental air)
        # - Sub-rumble HPF (80 Hz), gentle mud cut (240 Hz), presence lift (3.2 kHz),
        #   gentle de-ess (6.8 kHz), transparent 2.6:1 vocal leveling (preserves vibrato),
        #   subtle 8% filtered stereo room glue, and a -1.2 dB vocal pocket on instrumental.
        vocal_filter = (
            "[0:a]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,"
            "highpass=f=80:poles=2,"
            "equalizer=f=240:t=q:w=1.2:g=-1.2,"
            "equalizer=f=3200:t=q:w=1.4:g=1.8,"
            "equalizer=f=6800:t=q:w=2.0:g=-1.8,"
            "acompressor=threshold=-20dB:ratio=2.6:attack=10:release=110:makeup=1.5:knee=4,"
            "asplit=2[vdry][vwet];"
            "[vwet]highpass=f=300,lowpass=f=6200,aecho=0.8:0.88:61|97:0.10|0.06[vrev];"
            f"[vdry][vrev]amix=inputs=2:weights=0.92 0.08:normalize=0,volume={primary_gain:.3f},"
            # Vocal-only safety limiter (float domain): keeps screamed peaks from dragging the
            # master limiter. Slow release avoids audible pumping on sustained loud notes.
            "alimiter=limit=0.89:attack=8:release=160:level=disabled[a];"
        )
        inst_filter = (
            "[1:a]aresample=48000,aformat=sample_rates=48000:channel_layouts=stereo,"
            f"equalizer=f=2800:t=q:w=1.3:g=-1.2,volume={secondary_gain:.3f}[b];"
        )

    _run_ffmpeg(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(primary_path),
            "-i",
            str(secondary_path),
            "-filter_complex",
            (
                vocal_filter
                + inst_filter
                + "[a][b]amix=inputs=2:duration=longest:dropout_transition=2:normalize=0[out]"
            ),
            "-map",
            "[out]",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_f32le",
            str(output_path),
        ]
    )


def _measure_loudnorm_stats(
    input_path: Path,
    *,
    target_lufs: float,
    true_peak_dbtp: float,
    loudness_range_lu: float,
) -> dict[str, str] | None:
    """Run FFmpeg loudnorm analysis pass 1 so pass 2 executes true linear normalization."""
    resolved = _resolve_ffmpeg() or "ffmpeg"
    proc = subprocess.run(
        [
            resolved,
            "-y",
            "-i",
            str(input_path),
            "-vn",
            "-af",
            f"loudnorm=I={target_lufs:.1f}:TP={true_peak_dbtp:.1f}:LRA={loudness_range_lu:.1f}:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        timeout=120,
    )
    if proc.returncode != 0:
        return None
    matches = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, flags=re.DOTALL)
    if not matches:
        return None
    try:
        parsed = json.loads(matches[-1])
        if parsed.get("input_i") in (None, "-inf", "inf"):
            return None
        return parsed
    except json.JSONDecodeError:
        return None


def _encode_master(
    input_path: Path,
    output_path: Path,
    *,
    target_lufs: float,
    true_peak_dbtp: float,
    loudness_range_lu: float,
    export_format: str,
    bitrate: str,
    mastering_enabled: bool = True,
) -> None:
    codec_by_format = {
        "mp3": ("libmp3lame", "audio/mpeg"),
        "wav": ("pcm_s16le", "audio/wav"),
        "flac": ("flac", "audio/flac"),
    }
    codec, _mime_type = codec_by_format[export_format]
    command = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-acodec",
        codec,
    ]
    if mastering_enabled:
        stats = _measure_loudnorm_stats(
            input_path,
            target_lufs=target_lufs,
            true_peak_dbtp=true_peak_dbtp,
            loudness_range_lu=loudness_range_lu,
        )
        tp_linear = min(0.99, max(0.5, 10.0 ** (true_peak_dbtp / 20.0)))
        if stats:
            af = (
                f"loudnorm=I={target_lufs:.1f}:TP={true_peak_dbtp:.1f}:LRA={loudness_range_lu:.1f}"
                f":measured_I={stats['input_i']}:measured_TP={stats['input_tp']}"
                f":measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}"
                f":offset={stats['target_offset']}:linear=true:print_format=summary,"
                f"alimiter=limit={tp_linear:.4f}:attack=10:release=200:level=disabled"
            )
        else:
            af = f"alimiter=limit={tp_linear:.4f}:attack=10:release=200:level=disabled"
        command[command.index("-acodec"):command.index("-acodec")] = ["-af", af]
    else:
        # Mastering disabled: never ship hard-clipped output. Apply only a transparent
        # ceiling limiter so float peaks above 0 dBFS are not truncated by the 16-bit/MP3 encode.
        tp_linear = min(0.99, max(0.5, 10.0 ** (true_peak_dbtp / 20.0)))
        af = f"alimiter=limit={tp_linear:.4f}:attack=10:release=200:level=disabled"
        command[command.index("-acodec"):command.index("-acodec")] = ["-af", af]
    if export_format == "mp3":
        command.extend(["-b:a", bitrate])
    command.append(str(output_path))
    _run_ffmpeg(command)
