"""Copyright & Rights Protection service for Voice Conversion.

Provides:
- SHA-256 hashing of uploaded source/reference audio artifacts.
- Voice model license & authorization verification (honest, never fabricating clearance).
- Transparent, best-effort copyright risk screening (never claiming 100% detection).
- Structured Rights & Provenance Certificate generation (never claiming 100% copyright-free
  or immunity from Content ID / third-party claims).
"""

from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.all_models import ConversionJob, TakedownRequest, UploadedFile, VoiceModel

SCREENING_DISCLAIMER = (
    "Automated copyright risk screening is best-effort only. It cannot detect all "
    "copyrighted recordings, compositions, or lyrics, and does not guarantee immunity "
    "from YouTube Content ID or third-party copyright claims."
)

CERTIFICATE_DISCLAIMER = (
    "This Rights & Provenance Certificate records user-submitted attestations, model "
    "provenance, and audio SHA-256 digests at job creation time. It is NOT legal advice, "
    "does NOT certify that the output is 100% copyright-free, and does NOT guarantee "
    "protection against Content ID or third-party claims."
)

# Transparent filename heuristics for flagging likely third-party commercial releases
# for compliance review (strictly non-evasive; never alters audio/pitch/speed).
_COMMERCIAL_RELEASE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("official_release_label", re.compile(r"\b(official\s*(audio|video|mv|lyric|music))\b", re.IGNORECASE)),
    ("commercial_distributor_tag", re.compile(r"\b(vevo|topic|record(s)?|radio\s*edit|remaster(ed)?)\b", re.IGNORECASE)),
    ("karaoke_or_cover_source", re.compile(r"\b(karaoke|instrumental\s*version|original\s*artist)\b", re.IGNORECASE)),
)


def compute_storage_sha256(storage: Any, storage_key: Optional[str]) -> Optional[str]:
    """Compute SHA-256 hex digest of an uploaded audio object in storage."""
    if not storage or not storage_key:
        return None
    try:
        local_path = getattr(storage, "get_local_path", None)
        if callable(local_path):
            path = local_path(storage_key)
            if path and path.is_file():
                digest = hashlib.sha256()
                with path.open("rb") as fh:
                    for chunk in iter(lambda: fh.read(65536), b""):
                        digest.update(chunk)
                return digest.hexdigest()
        get_bytes = getattr(storage, "get_bytes", None)
        if callable(get_bytes):
            raw = get_bytes(storage_key)
            if raw:
                return hashlib.sha256(raw).hexdigest()
    except Exception:
        return None
    return None


def verify_voice_model_rights(vm: Optional[VoiceModel]) -> Dict[str, Any]:
    """Verify voice model active state, declared license, and evidence status."""
    if vm is None or not vm.is_active:
        return {
            "allowed": False,
            "reason": "Voice model is inactive or not authorized.",
            "license_type": getattr(vm, "license_type", None),
            "owner_name": getattr(vm, "owner_name", None),
            "model_version": None,
            "evidence_status": "missing_or_inactive",
        }

    license_type = (vm.license_type or "").strip()
    if not license_type:
        return {
            "allowed": False,
            "reason": "Voice model has no declared license type.",
            "license_type": None,
            "owner_name": vm.owner_name,
            "model_version": None,
            "evidence_status": "missing_license",
        }

    caps = vm.capabilities_json or {}
    evidence_ref = str(caps.get("rights_evidence_ref") or "").strip()
    model_version = str(caps.get("model_version") or vm.model_type or "rvc_v2").strip()
    evidence_status = "verified_evidence_ref" if evidence_ref else "declared_unverified"
    return {
        "allowed": True,
        "reason": None,
        "license_type": license_type,
        "owner_name": vm.owner_name,
        "model_version": model_version,
        "evidence_status": evidence_status,
        "evidence_ref": evidence_ref or None,
    }


def screen_copyright_risk(
    db: Session,
    *,
    vm: Optional[VoiceModel],
    source_filename: str,
    source_sha256: Optional[str],
    recording_rights_confirmed: bool,
    composition_rights_confirmed: bool,
    lyrics_rights_confirmed: bool,
    voice_authorization_confirmed: bool,
    granular_attestation_provided: bool,
) -> Dict[str, Any]:
    """Run honest, best-effort copyright risk screening before conversion.

    Returns:
      status: "blocked" | "pending_review" | "verified_attestation"
      block_reason: Optional[str] (non-None only when status == "blocked")
      flags: List[str]
    """
    now = datetime.now(timezone.utc).isoformat()
    flags: List[str] = []

    if not (
        voice_authorization_confirmed
        and recording_rights_confirmed
        and composition_rights_confirmed
        and lyrics_rights_confirmed
    ):
        return {
            "status": "blocked",
            "block_reason": (
                "Explicit confirmation of rights for the Recording, Composition, Lyrics, "
                "and Voice Model authorization is required before conversion."
            ),
            "flags": ["missing_rights_attestation"],
            "checked_at": now,
            "disclaimer": SCREENING_DISCLAIMER,
        }

    vm_check = verify_voice_model_rights(vm)
    if not vm_check["allowed"]:
        return {
            "status": "blocked",
            "block_reason": vm_check["reason"],
            "flags": [vm_check["evidence_status"]],
            "checked_at": now,
            "disclaimer": SCREENING_DISCLAIMER,
        }

    # Check active/actioned takedowns targeting this voice model or source SHA-256
    if vm is not None:
        takedowns = db.scalars(
            select(TakedownRequest).where(
                (TakedownRequest.target_voice_model_id == vm.id)
                | (TakedownRequest.target_reference == vm.slug)
                | (TakedownRequest.target_reference == source_sha256 if source_sha256 else False)
            )
        ).all()
        for td in takedowns:
            if td.status == "actioned":
                return {
                    "status": "blocked",
                    "block_reason": "Conversion blocked due to an actioned copyright takedown notice.",
                    "flags": [f"actioned_takedown:{td.id}"],
                    "checked_at": now,
                    "disclaimer": SCREENING_DISCLAIMER,
                }
            if td.status in ("received", "under_review"):
                flags.append(f"open_takedown_review:{td.id}")

    # Best-effort filename screening for obvious third-party commercial release tags
    for flag_name, pattern in _COMMERCIAL_RELEASE_PATTERNS:
        if pattern.search(source_filename or ""):
            flags.append(flag_name)

    if vm_check["evidence_status"] != "verified_evidence_ref":
        flags.append("voice_model_evidence_unverified")

    if not granular_attestation_provided:
        flags.append("legacy_bundled_rights_attestation")

    if not source_sha256:
        flags.append("source_audio_sha256_unavailable")

    copyright_status = "pending_review" if flags else "verified_attestation"
    return {
        "status": copyright_status,
        "block_reason": None,
        "flags": flags,
        "checked_at": now,
        "disclaimer": SCREENING_DISCLAIMER,
    }


def build_rights_provenance(
    *,
    job_id: str,
    vm: VoiceModel,
    src_file: UploadedFile,
    ref_file: Optional[UploadedFile],
    source_sha256: Optional[str],
    reference_sha256: Optional[str],
    voice_authorization_confirmed: bool,
    original_audio_rights_confirmed: bool,
    recording_rights_confirmed: bool,
    composition_rights_confirmed: bool,
    lyrics_rights_confirmed: bool,
    screening: Dict[str, Any],
) -> Dict[str, Any]:
    """Build persisted rights provenance metadata stored on ConversionJob.settings_json."""
    vm_check = verify_voice_model_rights(vm)
    attested_at = datetime.now(timezone.utc).isoformat()
    return {
        "job_id": job_id,
        "copyright_status": screening["status"],
        "is_copyright_free_certified": False,
        "commercial_clearance_status": (
            "attested_with_evidence_ref_not_copyright_free_guarantee"
            if screening["status"] == "verified_attestation"
            else "not_cleared_pending_review"
        ),
        "source_audio": {
            "file_id": str(src_file.id),
            "filename": src_file.original_filename,
            "sha256": source_sha256,
            "duration_seconds": src_file.duration_seconds,
        },
        "reference_audio": (
            {
                "file_id": str(ref_file.id),
                "filename": ref_file.original_filename,
                "sha256": reference_sha256,
                "duration_seconds": ref_file.duration_seconds,
            }
            if ref_file is not None
            else None
        ),
        "voice_model": {
            "id": str(vm.id),
            "slug": vm.slug,
            "name": vm.name,
            "model_type": vm.model_type,
            "model_version": vm_check["model_version"],
            "license_type": vm_check["license_type"],
            "owner_name": vm_check["owner_name"],
            "evidence_status": vm_check["evidence_status"],
            "evidence_ref": vm_check.get("evidence_ref"),
        },
        "attestation": {
            "voice_authorization_confirmed": voice_authorization_confirmed,
            "original_audio_rights_confirmed": original_audio_rights_confirmed,
            "recording_rights_confirmed": recording_rights_confirmed,
            "composition_rights_confirmed": composition_rights_confirmed,
            "lyrics_rights_confirmed": lyrics_rights_confirmed,
            "attested_at": attested_at,
        },
        "risk_screening": screening,
    }


def build_rights_certificate(
    job: ConversionJob,
    vm: Optional[VoiceModel],
    src_file: Optional[UploadedFile],
) -> Dict[str, Any]:
    """Build a verifiable Rights & Provenance Certificate for a ConversionJob."""
    settings_json = job.settings_json or {}
    prov = settings_json.get("rights_provenance") or {}
    copyright_status = prov.get("copyright_status") or (
        "pending_review"
        if (job.voice_authorization_confirmed and job.original_audio_rights_confirmed)
        else "blocked"
    )

    return {
        "certificate_version": "1.0",
        "certificate_type": "musickh_rights_provenance_record",
        "job_id": str(job.id),
        "job_status": job.status,
        "issued_at": datetime.now(timezone.utc).isoformat(),
        "copyright_status": copyright_status,
        # Strictly never certify 100% copyright-free without legal clearance.
        "is_copyright_free_certified": False,
        "commercial_clearance_status": prov.get(
            "commercial_clearance_status", "not_cleared_pending_review"
        ),
        "source_audio": prov.get("source_audio")
        or (
            {
                "file_id": str(src_file.id),
                "filename": src_file.original_filename,
                "sha256": None,
                "duration_seconds": src_file.duration_seconds,
            }
            if src_file is not None
            else None
        ),
        "reference_audio": prov.get("reference_audio"),
        "voice_model": prov.get("voice_model")
        or (
            {
                "id": str(vm.id),
                "slug": vm.slug,
                "name": vm.name,
                "model_type": vm.model_type,
                "model_version": vm.model_type,
                "license_type": vm.license_type,
                "owner_name": vm.owner_name,
                "evidence_status": "declared_unverified",
            }
            if vm is not None
            else None
        ),
        "attestation": prov.get("attestation")
        or {
            "voice_authorization_confirmed": bool(job.voice_authorization_confirmed),
            "original_audio_rights_confirmed": bool(job.original_audio_rights_confirmed),
            "recording_rights_confirmed": bool(job.original_audio_rights_confirmed),
            "composition_rights_confirmed": bool(job.original_audio_rights_confirmed),
            "lyrics_rights_confirmed": bool(job.original_audio_rights_confirmed),
            "attested_at": job.created_at.isoformat() if job.created_at else None,
        },
        "risk_screening": prov.get("risk_screening")
        or {
            "status": copyright_status,
            "flags": ["legacy_job_no_screening_record"],
            "checked_at": None,
            "disclaimer": SCREENING_DISCLAIMER,
        },
        "disclaimer": CERTIFICATE_DISCLAIMER,
    }
