"""
Isolated RVC v2 adapter; reference-conditioned conversion uses SoulX-Singer-SVC.
- RVCRemoteAdapter: RVC .pth conversion on a remote NVIDIA GPU.
- MockRVCAdapter: Local CPU / Apple Silicon dev mode using FFmpeg pitch & formant DSP.
"""

from __future__ import annotations

import logging
import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import httpx

from apps.workers.audio.processor import transcode_to_mp3


logger = logging.getLogger(__name__)


@dataclass
class RVCResult:
    output_path: Path
    mime_type: str
    engine_used: str


class RVCAdapter(ABC):
    @abstractmethod
    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float = 0.40,
        protect_ratio: float = 0.45,
        f0_method: str = "rmvpe",
        output_dir: Path = Path("."),
        reference_path: Optional[Path] = None,
        rms_mix_rate: float = 0.15,
        filter_radius: int = 5,
        autotune_mode: str = "auto",
        autotune_key: str = "",
    ) -> RVCResult:
        raise NotImplementedError


class RVCRemoteAdapter(RVCAdapter):
    CHUNK_THRESHOLD_SECONDS = 95.0
    CHUNK_SECONDS = 90.0
    CHUNK_OVERLAP_SECONDS = 0.5

    def __init__(self, worker_url: str, shared_secret: str) -> None:
        self.worker_url = worker_url.rstrip("/")
        self.shared_secret = shared_secret

    @staticmethod
    def _probe_duration(path: Path) -> float:
        try:
            proc = subprocess.run(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    str(path),
                ],
                capture_output=True,
                text=True,
                timeout=15,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                return float(proc.stdout.strip())
        except (OSError, ValueError, subprocess.SubprocessError):
            pass
        return 0.0

    def _convert_single(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float = 0.40,
        protect_ratio: float = 0.45,
        f0_method: str = "rmvpe",
        output_dir: Path = Path("."),
        output_stem: str = "rvc_output",
        rms_mix_rate: float = 0.15,
        filter_radius: int = 5,
        autotune_mode: str = "auto",
        autotune_key: str = "",
    ) -> RVCResult:
        headers = {"X-Worker-Secret": self.shared_secret} if self.shared_secret else {}
        upload_path = source_path
        temp_upload: Path | None = None
        if source_path.suffix.lower() == ".wav" and source_path.stat().st_size > 12 * 1024 * 1024:
            candidate = output_dir / f"_{output_stem}_upload.flac"
            proc = subprocess.run(
                ["ffmpeg", "-y", "-i", str(source_path), "-vn", "-acodec", "flac", "-compression_level", "2", str(candidate)],
                capture_output=True,
                timeout=60,
            )
            if proc.returncode == 0 and candidate.is_file():
                upload_path = candidate
                temp_upload = candidate

        try:
            with open(upload_path, "rb") as f:
                files = {"audio": (upload_path.name, f, "application/octet-stream")}
                data = {
                    "model_path": model_path,
                    "index_path": index_path or "",
                    "pitch_shift": str(pitch_shift),
                    "index_rate": str(index_rate),
                    "protect_ratio": str(protect_ratio),
                    "filter_radius": str(filter_radius),
                    "rms_mix_rate": str(rms_mix_rate),
                    "f0_method": f0_method,
                    "autotune_mode": autotune_mode,
                    "autotune_key": autotune_key,
                    "output_format": "flac",
                }
                timeout = httpx.Timeout(connect=30.0, read=600.0, write=300.0, pool=30.0)
                with httpx.Client(timeout=timeout) as client:
                    resp = client.post(f"{self.worker_url}/infer/rvc", data=data, files=files, headers=headers)
                    if resp.status_code == 422:
                        detail_snippet = resp.text[:500]
                        logger.warning("Remote /infer/rvc returned 422: %s", detail_snippet)
                        if "file" in detail_snippet.lower():
                            f.seek(0)
                            compat_files = {"file": (upload_path.name, f, "application/octet-stream")}
                            compat_data = {**data, "model": model_path}
                            resp = client.post(
                                f"{self.worker_url}/infer/rvc",
                                data=compat_data,
                                files=compat_files,
                                headers=headers,
                            )
                            if resp.status_code == 422:
                                logger.warning("Remote /infer/rvc compat retry also returned 422: %s", resp.text[:500])
                    resp.raise_for_status()
                    ctype = resp.headers.get("content-type", "").lower()
                    if "flac" in ctype:
                        out_path, out_mime = output_dir / f"{output_stem}.flac", "audio/flac"
                    elif "mpeg" in ctype:
                        out_path, out_mime = output_dir / f"{output_stem}.mp3", "audio/mpeg"
                    else:
                        out_path, out_mime = output_dir / f"{output_stem}.wav", "audio/wav"
                    out_path.write_bytes(resp.content)
        finally:
            if temp_upload and temp_upload.exists():
                temp_upload.unlink(missing_ok=True)

        return RVCResult(output_path=out_path, mime_type=out_mime, engine_used="rvc-remote-gpu")

    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float = 0.40,
        protect_ratio: float = 0.45,
        f0_method: str = "rmvpe",
        output_dir: Path = Path("."),
        reference_path: Optional[Path] = None,
        rms_mix_rate: float = 0.15,
        filter_radius: int = 5,
        autotune_mode: str = "auto",
        autotune_key: str = "",
    ) -> RVCResult:
        if reference_path is not None and reference_path.exists():
            raise RuntimeError(
                "Reference-conditioned conversion is not supported by the real RVC worker; "
                "use an authorized RVC model or the SoulX-Singer-SVC route."
            )

        duration = self._probe_duration(source_path)
        if duration <= self.CHUNK_THRESHOLD_SECONDS:
            return self._convert_single(
                source_path,
                model_path,
                index_path,
                pitch_shift,
                index_rate,
                protect_ratio,
                f0_method,
                output_dir,
                rms_mix_rate=rms_mix_rate,
                filter_radius=filter_radius,
                autotune_mode=autotune_mode,
                autotune_key=autotune_key,
            )

        segments: list[tuple[float, float]] = []
        pos = 0.0
        while pos < duration:
            remaining = duration - pos
            if remaining <= self.CHUNK_SECONDS + 3.0:
                segments.append((pos, remaining))
                break
            segments.append((pos, self.CHUNK_SECONDS + self.CHUNK_OVERLAP_SECONDS))
            pos += self.CHUNK_SECONDS

        temp_files: list[Path] = []
        chunk_outputs: list[Path] = []
        try:
            for idx, (start, seg_dur) in enumerate(segments):
                chunk_in = output_dir / f"_rvc_chunk_in_{idx}.flac"
                temp_files.append(chunk_in)
                proc = subprocess.run(
                    [
                        "ffmpeg",
                        "-y",
                        "-ss",
                        f"{start:.3f}",
                        "-t",
                        f"{seg_dur:.3f}",
                        "-i",
                        str(source_path),
                        "-vn",
                        "-ar",
                        "44100",
                        "-ac",
                        "2",
                        "-acodec",
                        "flac",
                        "-compression_level",
                        "2",
                        str(chunk_in),
                    ],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                if proc.returncode != 0 or not chunk_in.is_file():
                    raise RuntimeError(f"Failed to split RVC audio chunk {idx}: {proc.stderr[-300:]}")
                res = self._convert_single(
                    chunk_in,
                    model_path,
                    index_path,
                    pitch_shift,
                    index_rate,
                    protect_ratio,
                    f0_method,
                    output_dir,
                    output_stem=f"_rvc_chunk_out_{idx}",
                    rms_mix_rate=rms_mix_rate,
                    filter_radius=filter_radius,
                    autotune_mode=autotune_mode,
                    autotune_key=autotune_key,
                )
                temp_files.append(res.output_path)
                chunk_outputs.append(res.output_path)

            merged_wav = output_dir / "rvc_output.wav"
            if len(chunk_outputs) == 1:
                proc = subprocess.run(
                    ["ffmpeg", "-y", "-i", str(chunk_outputs[0]), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(merged_wav)],
                    capture_output=True,
                    text=True,
                    timeout=120,
                )
            else:
                cmd = ["ffmpeg", "-y"]
                for cp in chunk_outputs:
                    cmd.extend(["-i", str(cp)])
                filter_parts: list[str] = []
                prev = "[0:a]"
                for idx in range(1, len(chunk_outputs)):
                    out_label = "[aout]" if idx == len(chunk_outputs) - 1 else f"[a{idx}]"
                    filter_parts.append(
                        f"{prev}[{idx}:a]acrossfade=d={self.CHUNK_OVERLAP_SECONDS:.2f}:c1=qsin:c2=qsin{out_label}"
                    )
                    prev = out_label
                cmd.extend(
                    [
                        "-filter_complex",
                        ";".join(filter_parts),
                        "-map",
                        "[aout]",
                        "-ar",
                        "44100",
                        "-ac",
                        "2",
                        "-c:a",
                        "pcm_s16le",
                        str(merged_wav),
                    ]
                )
                proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
            if proc.returncode != 0 or not merged_wav.is_file():
                raise RuntimeError(f"Failed to merge RVC audio chunks: {proc.stderr[-300:]}")
            return RVCResult(output_path=merged_wav, mime_type="audio/wav", engine_used="rvc-remote-gpu")
        finally:
            for tf in temp_files:
                tf.unlink(missing_ok=True)


class MockRVCAdapter(RVCAdapter):
    def convert(
        self,
        source_path: Path,
        model_path: str,
        index_path: str | None,
        pitch_shift: int,
        index_rate: float = 0.40,
        protect_ratio: float = 0.45,
        f0_method: str = "rmvpe",
        output_dir: Path = Path("."),
        reference_path: Optional[Path] = None,
        rms_mix_rate: float = 0.15,
        filter_radius: int = 5,
        autotune_mode: str = "auto",
        autotune_key: str = "",
    ) -> RVCResult:
        mp3_out = output_dir / ("zeroshot_mock_output.mp3" if reference_path else "rvc_mock_output.mp3")
        semitones = max(-12, min(12, pitch_shift))
        if semitones == 0:
            af = "aresample=44100,alimiter=limit=0.92:attack=2:release=50:level=disabled"
        else:
            pitch_factor = 2 ** (semitones / 12.0)
            inv_tempo = max(0.5, min(2.0, 1.0 / pitch_factor))
            af = (
                f"aresample=44100,asetrate=44100*{pitch_factor:.4f},"
                f"aresample=44100,atempo={inv_tempo:.4f},"
                "alimiter=limit=0.92:attack=2:release=50:level=disabled"
            )
        cmd = ["ffmpeg", "-y", "-i", str(source_path), "-af", af, "-acodec", "libmp3lame", "-b:a", "192k", str(mp3_out)]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode != 0:
            transcode_to_mp3(source_path, mp3_out)
        return RVCResult(output_path=mp3_out, mime_type="audio/mpeg", engine_used="seed-vc-mock-cpu" if reference_path else "rvc-mock-cpu")


def mix_vocals_and_instrumental(vocals_path: Path, instrumental_path: Path, output_path: Path) -> Path:
    cmd = [
        "ffmpeg", "-y", "-i", str(vocals_path), "-i", str(instrumental_path),
        "-filter_complex", "[0:a]volume=1.15[v];[1:a]volume=0.95[i];[v][i]amix=inputs=2:duration=longest:dropout_transition=2",
        "-acodec", "libmp3lame", "-b:a", "192k", str(output_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        transcode_to_mp3(vocals_path, output_path)
    return output_path
