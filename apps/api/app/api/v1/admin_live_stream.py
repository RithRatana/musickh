"""Real-Time Admin Live Telemetry SSE Stream & Owner Alert Dispatch Channels."""

from __future__ import annotations

import asyncio
import json
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_super_admin, verify_csrf
from app.core.config import get_settings
from app.db.session import SessionLocal, get_db
from app.models.all_models import (
    AuditLog,
    ConversionJob,
    GenerationJob,
    SeparationJob,
    Song,
    SystemSetting,
    User,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin", tags=["Admin Live Telemetry & Alerts"])

ALERT_CHANNELS_SETTING_KEY = "admin_alert_channels:v1"


def _mask_secret(value: str) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        return ""
    if len(cleaned) <= 8:
        return "••••"
    return f"{cleaned[:4]}••••••{cleaned[-4:]}"


def _collect_live_snapshot() -> Dict[str, Any]:
    """Collect a lightweight real-time operational snapshot using a short-lived DB session."""
    db = SessionLocal()
    try:
        db_ok = True
        try:
            db.execute(text("SELECT 1"))
        except Exception:
            db_ok = False

        total_users = db.scalar(select(func.count(User.id))) or 0
        active_users = db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
        total_songs = db.scalar(select(func.count(Song.id))) or 0

        active_statuses = ["queued", "running", "processing"]
        active_jobs = sum(
            int(db.scalar(select(func.count(model.id)).where(model.status.in_(active_statuses))) or 0)
            for model in (GenerationJob, ConversionJob, SeparationJob)
        )
        failed_jobs = sum(
            int(db.scalar(select(func.count(model.id)).where(model.status == "failed")) or 0)
            for model in (GenerationJob, ConversionJob, SeparationJob)
        )

        recent_audits = db.scalars(
            select(AuditLog).order_by(AuditLog.created_at.desc()).limit(5)
        ).all()

        load_1m = 0.0
        try:
            load_1m = round(os.getloadavg()[0], 2)
        except OSError:
            load_1m = 0.0

        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "database_ok": db_ok,
            "total_users": int(total_users),
            "active_users": int(active_users),
            "total_songs": int(total_songs),
            "active_jobs": active_jobs,
            "failed_jobs": failed_jobs,
            "cpu_count": os.cpu_count() or 1,
            "load_avg_1m": load_1m,
            "recent_events": [
                {
                    "id": str(ev.id),
                    "action": ev.action,
                    "target_type": ev.target_type,
                    "created_at": ev.created_at.isoformat() if ev.created_at else None,
                }
                for ev in recent_audits
            ],
        }
    finally:
        db.close()


@router.get("/live/stream")
async def stream_admin_live_telemetry(
    request: Request,
    _admin: User = Depends(require_admin),
):
    """Server-Sent Events (SSE) stream pushing real-time platform telemetry every 3 seconds."""

    async def event_generator():
        while True:
            if await request.is_disconnected():
                break
            try:
                payload = await asyncio.to_thread(_collect_live_snapshot)
                yield f"event: telemetry\ndata: {json.dumps(payload)}\n\n"
            except Exception:
                err_payload = {
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "database_ok": False,
                }
                yield f"event: telemetry\ndata: {json.dumps(err_payload)}\n\n"
            await asyncio.sleep(3)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


class AlertChannelsUpdateRequest(BaseModel):
    telegram_enabled: bool = False
    telegram_bot_token: Optional[str] = Field(default=None, max_length=256)
    telegram_chat_id: Optional[str] = Field(default=None, max_length=128)
    webhook_enabled: bool = False
    webhook_url: Optional[str] = Field(default=None, max_length=512)
    notify_on_failed_jobs: bool = True
    notify_on_security_alerts: bool = True


def _load_alert_channels(db: Session) -> Dict[str, Any]:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == ALERT_CHANNELS_SETTING_KEY))
    if row and isinstance(row.value_json, dict):
        return dict(row.value_json)
    return {
        "telegram_enabled": False,
        "telegram_bot_token": "",
        "telegram_chat_id": "",
        "webhook_enabled": False,
        "webhook_url": "",
        "notify_on_failed_jobs": True,
        "notify_on_security_alerts": True,
    }


def _public_alert_channels_view(cfg: Dict[str, Any]) -> Dict[str, Any]:
    tg_token = str(cfg.get("telegram_bot_token") or "").strip()
    tg_chat = str(cfg.get("telegram_chat_id") or "").strip()
    wh_url = str(cfg.get("webhook_url") or "").strip()
    return {
        "telegram": {
            "enabled": bool(cfg.get("telegram_enabled")),
            "configured": bool(tg_token and tg_chat),
            "bot_token_masked": _mask_secret(tg_token),
            "chat_id": tg_chat,
        },
        "webhook": {
            "enabled": bool(cfg.get("webhook_enabled")),
            "configured": bool(wh_url),
            "url_masked": _mask_secret(wh_url),
        },
        "notify_on_failed_jobs": bool(cfg.get("notify_on_failed_jobs", True)),
        "notify_on_security_alerts": bool(cfg.get("notify_on_security_alerts", True)),
    }


@router.get("/alerts/channels")
def get_alert_channels(
    _owner: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Owner-only masked view of Telegram & Webhook incident alert channels."""
    return _public_alert_channels_view(_load_alert_channels(db))


@router.put("/alerts/channels", dependencies=[Depends(verify_csrf)])
def update_alert_channels(
    payload: AlertChannelsUpdateRequest,
    request: Request,
    owner: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Owner-only update for Telegram Bot & Slack/Discord Webhook incident alert channels."""
    current = _load_alert_channels(db)
    if payload.webhook_url is not None and payload.webhook_url.strip():
        if not payload.webhook_url.strip().startswith("https://"):
            raise HTTPException(status_code=400, detail="Webhook URL must use HTTPS.")

    updated = {
        "telegram_enabled": payload.telegram_enabled,
        "telegram_bot_token": (
            payload.telegram_bot_token.strip()
            if payload.telegram_bot_token is not None and payload.telegram_bot_token.strip()
            else current.get("telegram_bot_token", "")
        ),
        "telegram_chat_id": (
            payload.telegram_chat_id.strip()
            if payload.telegram_chat_id is not None
            else current.get("telegram_chat_id", "")
        ),
        "webhook_enabled": payload.webhook_enabled,
        "webhook_url": (
            payload.webhook_url.strip()
            if payload.webhook_url is not None and payload.webhook_url.strip()
            else current.get("webhook_url", "")
        ),
        "notify_on_failed_jobs": payload.notify_on_failed_jobs,
        "notify_on_security_alerts": payload.notify_on_security_alerts,
    }

    row = db.scalar(select(SystemSetting).where(SystemSetting.key == ALERT_CHANNELS_SETTING_KEY))
    if row:
        row.value_json = updated
        row.updated_at = datetime.now(timezone.utc)
    else:
        db.add(
            SystemSetting(
                key=ALERT_CHANNELS_SETTING_KEY,
                value_json=updated,
                description="Owner real-time incident alert channels (Telegram & Webhook)",
            )
        )

    record_audit_log(
        db,
        action="admin.alert_channels_updated",
        target_type="alert_channels",
        target_id="v1",
        actor_user_id=owner.id,
        ip_address=request.client.host if request.client else None,
        details={
            "telegram_enabled": updated["telegram_enabled"],
            "webhook_enabled": updated["webhook_enabled"],
        },
    )
    db.commit()
    return _public_alert_channels_view(updated)


def _send_https_json(url: str, body: Dict[str, Any]) -> Dict[str, Any]:
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json", "User-Agent": "MusicKH-AI-Monitor/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=8) as resp:
        return {"ok": 200 <= resp.status < 300, "status_code": resp.status}


@router.post("/alerts/test", dependencies=[Depends(verify_csrf)])
def test_alert_channels(
    request: Request,
    owner: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Send a real test alert to configured Telegram and/or Webhook channels."""
    cfg = _load_alert_channels(db)
    settings = get_settings()
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    message = f"[MusicKH AI · {settings.APP_ENV}] Test incident alert triggered by Owner at {ts}."

    results: Dict[str, Any] = {}
    tg_token = str(cfg.get("telegram_bot_token") or "").strip()
    tg_chat = str(cfg.get("telegram_chat_id") or "").strip()
    wh_url = str(cfg.get("webhook_url") or "").strip()

    if cfg.get("telegram_enabled") and tg_token and tg_chat:
        try:
            tg_url = f"https://api.telegram.org/bot{tg_token}/sendMessage"
            results["telegram"] = _send_https_json(tg_url, {"chat_id": tg_chat, "text": message})
        except urllib.error.URLError as exc:
            results["telegram"] = {"ok": False, "error": str(exc.reason)}
        except Exception as exc:
            results["telegram"] = {"ok": False, "error": str(exc)}
    else:
        results["telegram"] = {"ok": False, "status": "Not Configured"}

    if cfg.get("webhook_enabled") and wh_url.startswith("https://"):
        try:
            results["webhook"] = _send_https_json(
                wh_url,
                {"text": message, "content": message, "source": "musickh-ai-admin", "timestamp": ts},
            )
        except urllib.error.URLError as exc:
            results["webhook"] = {"ok": False, "error": str(exc.reason)}
        except Exception as exc:
            results["webhook"] = {"ok": False, "error": str(exc)}
    else:
        results["webhook"] = {"ok": False, "status": "Not Configured"}

    record_audit_log(
        db,
        action="admin.alert_channels_tested",
        target_type="alert_channels",
        target_id="v1",
        actor_user_id=owner.id,
        ip_address=request.client.host if request.client else None,
        details={"telegram_ok": bool(results["telegram"].get("ok")), "webhook_ok": bool(results["webhook"].get("ok"))},
    )
    db.commit()
    return {"results": results}
