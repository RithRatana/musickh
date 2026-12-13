"""User profile, settings, credits, and notifications routes."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, verify_csrf
from app.core.config import get_settings
from app.core.security import hash_password, validate_upload_file, verify_password
from app.db.session import get_db
from app.models.all_models import Credit, CreditTransaction, Notification, SessionRecord, UploadedFile, User, UserProfile
from app.schemas.common import ChangePasswordRequest, ProfileUpdateRequest
from app.services.storage import get_storage_adapter

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    credit = db.scalar(select(Credit).where(Credit.user_id == user.id))
    avatar_url = None
    if profile and profile.avatar_url:
        avatar_url = get_storage_adapter().create_signed_download_url(profile.avatar_url, filename="profile-avatar")
    return {
        "id": str(user.id),
        "email": user.email,
        "avatar_url": avatar_url,
        "role": user.role,
        "display_name": profile.display_name if profile else user.email,
        "bio": profile.bio if profile else "",
        "preferred_language": profile.preferred_language if profile else "en",
        "preferred_theme": profile.preferred_theme if profile else "dark",
        "credits": {
            "balance": credit.balance if credit else 0,
            "lifetime_earned": credit.lifetime_earned if credit else 0,
            "lifetime_spent": credit.lifetime_spent if credit else 0,
        },
    }


@router.patch("/profile", dependencies=[Depends(verify_csrf)])
def update_profile(body: ProfileUpdateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    if not profile:
        profile = UserProfile(user_id=user.id, display_name=user.email)
        db.add(profile)
    if body.email is not None:
        email = body.email.lower().strip()
        existing = db.scalar(select(User).where(User.email == email, User.role == user.role, User.id != user.id))
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
        user.email = email
    if body.display_name is not None:
        profile.display_name = body.display_name.strip()
    if body.bio is not None:
        profile.bio = body.bio.strip()
    if body.preferred_language is not None:
        profile.preferred_language = body.preferred_language
    if body.preferred_theme is not None:
        profile.preferred_theme = body.preferred_theme
    db.commit()
    return {"message": "Profile updated.", "display_name": profile.display_name}


@router.post("/profile/avatar", dependencies=[Depends(verify_csrf)])
async def upload_profile_avatar(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    data = await file.read()
    try:
        safe_name = validate_upload_file(
            filename=file.filename or "profile-avatar",
            content_type=file.content_type or "",
            data=data,
            kind="image",
            max_bytes=min(settings.max_upload_bytes, 10 * 1024 * 1024),
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    storage = get_storage_adapter(settings)
    storage_key = f"uploads/{user.id}/avatar/{uuid.uuid4().hex}_{safe_name}"
    storage.put_bytes(storage_key, data, content_type=file.content_type or "application/octet-stream")
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    if not profile:
        profile = UserProfile(user_id=user.id, display_name=user.email)
        db.add(profile)
    if profile.avatar_url:
        storage.delete(profile.avatar_url)
        old_file = db.scalar(select(UploadedFile).where(UploadedFile.storage_key == profile.avatar_url))
        if old_file:
            old_file.deleted_at = datetime.now(timezone.utc)
    profile.avatar_url = storage_key
    db.commit()
    return {"message": "Profile photo updated.", "avatar_url": storage.create_signed_download_url(storage_key, filename="profile-avatar")}


@router.post("/change-password", dependencies=[Depends(verify_csrf)])
def change_password(body: ChangePasswordRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return {"message": "Password changed successfully."}


@router.get("/sessions")
def list_user_sessions(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    current_sid = getattr(request.state, "session_id", "")
    rows = db.scalars(
        select(SessionRecord)
        .where(SessionRecord.user_id == user.id, SessionRecord.revoked_at.is_(None), SessionRecord.expires_at > now)
        .order_by(desc(SessionRecord.created_at))
    ).all()
    return {
        "items": [
            {
                "id": str(session.id),
                "is_current": str(session.id) == current_sid,
                "ip_address": session.ip_address or "unknown",
                "user_agent": session.user_agent or "unknown",
                "created_at": session.created_at.isoformat(),
                "expires_at": session.expires_at.isoformat(),
            }
            for session in rows
        ],
        "total": len(rows),
    }


@router.post("/sessions/{session_id}/revoke", dependencies=[Depends(verify_csrf)])
def revoke_user_session(session_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        sid = uuid.UUID(session_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid session_id.") from exc
    session = db.scalar(select(SessionRecord).where(SessionRecord.id == sid, SessionRecord.user_id == user.id, SessionRecord.revoked_at.is_(None)))
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    session.revoked_at = datetime.now(timezone.utc)
    db.commit()
    return {"revoked": True, "session_id": str(session.id)}


@router.get("/credits")
def get_credits(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    credit = db.scalar(select(Credit).where(Credit.user_id == user.id))
    txs = db.scalars(
        select(CreditTransaction)
        .where(CreditTransaction.user_id == user.id)
        .order_by(desc(CreditTransaction.created_at))
        .limit(50)
    ).all()
    return {
        "balance": credit.balance if credit else 0,
        "lifetime_earned": credit.lifetime_earned if credit else 0,
        "lifetime_spent": credit.lifetime_spent if credit else 0,
        "transactions": [
            {
                "id": str(t.id),
                "amount": t.amount,
                "balance_after": t.balance_after,
                "tx_type": t.tx_type,
                "description": t.description,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
    }


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(desc(Notification.created_at))
        .limit(30)
    ).all()
    return {
        "unread_count": sum(1 for n in items if not n.is_read),
        "items": [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "is_read": n.is_read,
                "link_url": n.link_url,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ],
    }


@router.post("/notifications/{notification_id}/read", dependencies=[Depends(verify_csrf)])
def mark_notification_read(
    notification_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    notif = db.scalar(
        select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"message": "Marked as read."}


@router.delete("/notifications", dependencies=[Depends(verify_csrf)])
def clear_notifications(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    rows = db.scalars(
        select(Notification).where(Notification.user_id == user.id)
    ).all()
    cleared = len(rows)
    for row in rows:
        db.delete(row)
    db.commit()
    return {"cleared": cleared, "status": "ok"}

