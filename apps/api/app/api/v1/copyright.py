"""Copyright / voice-rights takedown intake and Admin review workflow.

- Public intake: a rights holder may file a notice without an account.
- Admin review: separate Admin authorization domain (``require_admin``);
  customer sessions can never reach these endpoints.
- No voice model is ever deactivated automatically. The four protected
  voices are hard-blocked from deactivation through this flow.
"""

from __future__ import annotations

import hmac
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, verify_csrf
from app.core.config import get_settings
from app.db.session import get_db
from app.models.all_models import AuditLog, ConversionJob, TakedownRequest, User, VoiceModel

router = APIRouter(tags=["Copyright Takedown"])

# Protected voices MUST never be deactivated through a takedown action.
PROTECTED_VOICE_SLUGS = frozenset(
    {
        "authorized-khmer-male-rvc-v2",
        "authorized-khmer-female-rvc-v2",
        "authorized-khmer-classic-rvc-v2",
        "authorized-khmer-vocalist-rvc-v2",
    }
)
PROTECTED_VOICE_PATHS = frozenset(
    {
        "keo-sarath.pth",
        "pen-ran.pth",
        "sinn-sisamouth.pth",
        "in-yeng.pth",
    }
)

# Loose rate-limit knobs would live in infra; keep validation strict here.
_TARGET_TYPES = {"voice_model", "generated_output", "job", "other"}


class TakedownIntakeBody(BaseModel):
    reporter_name: str = Field(min_length=2, max_length=200)
    reporter_email: EmailStr
    target_type: str
    target_reference: str = Field(min_length=1, max_length=256)
    claim: str = Field(min_length=10, max_length=5000)
    good_faith_confirmed: bool = False


class TakedownReviewBody(BaseModel):
    status: str  # under_review | actioned | rejected
    review_notes: Optional[str] = Field(default=None, max_length=5000)
    deactivate_voice_model_id: Optional[uuid.UUID] = None


def _is_protected(vm: VoiceModel) -> bool:
    if vm.slug in PROTECTED_VOICE_SLUGS:
        return True
    model_path = (vm.model_path or "").rsplit("/", 1)[-1]
    return model_path in PROTECTED_VOICE_PATHS


@router.post("/copyright/takedown", status_code=status.HTTP_201_CREATED)
def submit_takedown(
    body: TakedownIntakeBody,
    request: Request,
    db: Session = Depends(get_db),
):
    if body.target_type not in _TARGET_TYPES:
        raise HTTPException(status_code=400, detail="Invalid target_type.")
    if not body.good_faith_confirmed:
        raise HTTPException(
            status_code=400,
            detail="You must confirm the notice is submitted in good faith and is accurate.",
        )

    target_voice_model_id = None
    if body.target_type == "voice_model":
        vm = db.scalar(
            select(VoiceModel).where(
                (VoiceModel.slug == body.target_reference) | (VoiceModel.id == _safe_uuid(body.target_reference))
            )
        )
        if vm:
            target_voice_model_id = vm.id

    notice = TakedownRequest(
        reporter_user_id=None,
        reporter_name=body.reporter_name.strip(),
        reporter_email=str(body.reporter_email).strip(),
        target_type=body.target_type,
        target_reference=body.target_reference.strip(),
        target_voice_model_id=target_voice_model_id,
        claim=body.claim.strip(),
        good_faith_confirmed=True,
        status="received",
    )
    db.add(notice)
    db.commit()
    return {
        "takedown_id": str(notice.id),
        "status": notice.status,
        "message": "Notice received. Our compliance team will review it.",
    }


def _is_protected_reference(target_reference: str) -> bool:
    ref = (target_reference or "").strip()
    if ref in PROTECTED_VOICE_SLUGS:
        return True
    return ref.rsplit("/", 1)[-1] in PROTECTED_VOICE_PATHS


def _require_internal_service_token(
    x_internal_token: Optional[str] = Header(default=None, alias="X-Internal-Token"),
) -> None:
    expected = (get_settings().INTERNAL_SERVICE_TOKEN or "").strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal service authentication is not configured.",
        )
    if not x_internal_token or not hmac.compare_digest(x_internal_token.strip(), expected):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid internal service token.",
        )


def _serialize_takedown(
    r: TakedownRequest,
    voices_by_id: dict[uuid.UUID, VoiceModel],
    job_copyright_statuses: Optional[dict[str, str]] = None,
) -> dict:
    return {
        "id": str(r.id),
        "reporter_name": r.reporter_name,
        "reporter_email": r.reporter_email,
        "target_type": r.target_type,
        "target_reference": r.target_reference,
        "target_voice_model_id": str(r.target_voice_model_id) if r.target_voice_model_id else None,
        "target_voice_is_protected": (
            _is_protected(voices_by_id[r.target_voice_model_id])
            if r.target_voice_model_id in voices_by_id
            else _is_protected_reference(r.target_reference)
        ),
        "target_job_copyright_status": (
            (job_copyright_statuses or {}).get(r.target_reference)
            if r.target_type == "job"
            else None
        ),
        "claim": r.claim,
        "review_notes": r.review_notes,
        "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
        "status": r.status,
        "action_taken": r.action_taken,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def _lookup_job_copyright_statuses(db: Session, rows: list[TakedownRequest]) -> dict[str, str]:
    job_ids = [
        uid
        for r in rows
        if r.target_type == "job"
        for uid in [_safe_uuid(r.target_reference)]
        if uid is not None
    ]
    if not job_ids:
        return {}
    jobs = db.scalars(select(ConversionJob).where(ConversionJob.id.in_(job_ids))).all()
    result: dict[str, str] = {}
    for j in jobs:
        prov = (j.settings_json or {}).get("rights_provenance") or {}
        status_val = prov.get("copyright_status") or (
            "pending_review"
            if (j.voice_authorization_confirmed and j.original_audio_rights_confirmed)
            else "blocked"
        )
        result[str(j.id)] = str(status_val)
    return result


def _list_takedowns_impl(db: Session, status_filter: Optional[str]) -> dict:
    stmt = select(TakedownRequest).order_by(TakedownRequest.created_at.desc())
    if status_filter:
        stmt = stmt.where(TakedownRequest.status == status_filter)
    rows = db.scalars(stmt.limit(500)).all()
    voice_ids = {r.target_voice_model_id for r in rows if r.target_voice_model_id}
    voices_by_id = (
        {vm.id: vm for vm in db.scalars(select(VoiceModel).where(VoiceModel.id.in_(voice_ids))).all()}
        if voice_ids
        else {}
    )
    job_statuses = _lookup_job_copyright_statuses(db, list(rows))
    return {"items": [_serialize_takedown(r, voices_by_id, job_statuses) for r in rows]}


def _get_takedown_impl(db: Session, takedown_id: uuid.UUID) -> dict:
    notice = db.get(TakedownRequest, takedown_id)
    if not notice:
        raise HTTPException(status_code=404, detail="Takedown request not found.")
    voices_by_id = {}
    if notice.target_voice_model_id:
        vm = db.get(VoiceModel, notice.target_voice_model_id)
        if vm:
            voices_by_id[vm.id] = vm
    job_statuses = _lookup_job_copyright_statuses(db, [notice])
    return _serialize_takedown(notice, voices_by_id, job_statuses)


def _review_takedown_impl(
    db: Session,
    takedown_id: uuid.UUID,
    body: TakedownReviewBody,
    actor_user_id: Optional[uuid.UUID],
    admin_actor_id: Optional[str] = None,
    admin_actor_email: Optional[str] = None,
) -> dict:
    if body.status not in {"under_review", "actioned", "rejected"}:
        raise HTTPException(status_code=400, detail="Invalid review status.")

    notice = db.get(TakedownRequest, takedown_id)
    if not notice:
        raise HTTPException(status_code=404, detail="Takedown request not found.")

    action_taken = None
    if body.deactivate_voice_model_id is not None:
        vm = db.get(VoiceModel, body.deactivate_voice_model_id)
        if not vm:
            raise HTTPException(status_code=404, detail="Voice model not found.")
        if _is_protected(vm):
            raise HTTPException(
                status_code=403,
                detail="Protected voice models cannot be deactivated via takedown.",
            )
        vm.is_active = False
        action_taken = f"deactivated_voice_model:{vm.slug}"

    notice.status = body.status
    if actor_user_id is not None:
        notice.reviewer_user_id = actor_user_id
    notice.review_notes = body.review_notes
    notice.reviewed_at = datetime.now(timezone.utc)
    if action_taken:
        notice.action_taken = action_taken
    details = {
        "status": notice.status,
        "action_taken": notice.action_taken,
    }
    if admin_actor_id:
        details["admin_actor_id"] = admin_actor_id
    if admin_actor_email:
        details["admin_actor_email"] = admin_actor_email
    db.add(
        AuditLog(
            actor_user_id=actor_user_id,
            action="copyright.takedown_review",
            target_type="takedown_request",
            target_id=str(notice.id),
            details_json=details,
        )
    )
    db.commit()
    return {
        "takedown_id": str(notice.id),
        "status": notice.status,
        "action_taken": notice.action_taken,
    }


@router.get("/admin/copyright/takedowns")
def list_takedowns(
    status_filter: Optional[str] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return _list_takedowns_impl(db, status_filter)


@router.get("/admin/copyright/takedowns/{takedown_id}")
def get_takedown(
    takedown_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return _get_takedown_impl(db, takedown_id)


@router.post(
    "/admin/copyright/takedowns/{takedown_id}/review",
    dependencies=[Depends(verify_csrf)],
)
def review_takedown(
    takedown_id: uuid.UUID,
    body: TakedownReviewBody,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return _review_takedown_impl(db, takedown_id, body, actor_user_id=admin.id)


@router.get(
    "/internal/copyright/takedowns",
    dependencies=[Depends(_require_internal_service_token)],
)
def internal_list_takedowns(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return _list_takedowns_impl(db, status_filter)


@router.get(
    "/internal/copyright/takedowns/{takedown_id}",
    dependencies=[Depends(_require_internal_service_token)],
)
def internal_get_takedown(
    takedown_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    return _get_takedown_impl(db, takedown_id)


@router.post(
    "/internal/copyright/takedowns/{takedown_id}/review",
    dependencies=[Depends(_require_internal_service_token)],
)
def internal_review_takedown(
    takedown_id: uuid.UUID,
    body: TakedownReviewBody,
    x_admin_actor_id: Optional[str] = Header(default=None, alias="X-Admin-Actor-Id"),
    x_admin_actor_email: Optional[str] = Header(default=None, alias="X-Admin-Actor-Email"),
    db: Session = Depends(get_db),
):
    return _review_takedown_impl(
        db,
        takedown_id,
        body,
        actor_user_id=None,
        admin_actor_id=x_admin_actor_id,
        admin_actor_email=x_admin_actor_email,
    )


def _safe_uuid(value: str) -> Optional[uuid.UUID]:
    try:
        return uuid.UUID(value)
    except (ValueError, AttributeError):
        return None
