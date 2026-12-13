"""Public Contact Support submission endpoint with validation, sanitization, spam protection, and rate limiting."""

from __future__ import annotations

import re
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy.orm import Session

from app.core.rate_limit import RateLimiter
from app.db.session import get_db
from app.services.audit import record_audit_log

router = APIRouter(prefix="/support", tags=["Support"])
_support_limiter = RateLimiter()

InquiryType = Literal[
    "general_support",
    "technical_support",
    "account_login",
    "ai_music_generation",
    "voice_conversion",
    "billing_payments",
    "feedback_suggestions",
    "business_inquiries",
    "other",
]

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _sanitize_text(value: str) -> str:
    cleaned = _CONTROL_CHARS_RE.sub("", value or "").strip()
    return re.sub(r"\s{3,}", "  ", cleaned)


class SupportContactRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=160)
    inquiry_type: InquiryType = "general_support"
    message: str = Field(min_length=10, max_length=3000)
    privacy_consent: bool
    locale: Literal["en", "km"] = "en"
    # Honeypot field for automated spam bots; must remain empty
    website: str = Field(default="", max_length=200)

    @field_validator("full_name", "subject", "message", mode="before")
    @classmethod
    def clean_fields(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Invalid text input.")
        return _sanitize_text(v)

    @field_validator("privacy_consent")
    @classmethod
    def require_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Privacy consent is required.")
        return v


@router.post("/contact", status_code=status.HTTP_201_CREATED)
def submit_support_contact(
    body: SupportContactRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"

    # Reject automated spam bots silently-hard with 400
    if body.website.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid support submission.",
        )

    # Strict anti-spam rate limit: 5 support requests per 10 minutes per IP
    allowed, _ = _support_limiter.check(f"support:{client_ip}", limit=5, window_seconds=600)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many support requests. Please wait a few minutes before trying again.",
        )

    ticket_id = f"SUP-{uuid.uuid4().hex[:8].upper()}"

    record_audit_log(
        db,
        action="support.contact_submitted",
        target_type="support_ticket",
        target_id=ticket_id,
        ip_address=client_ip,
        details={
            "full_name": body.full_name,
            "email": str(body.email).lower(),
            "subject": body.subject,
            "inquiry_type": body.inquiry_type,
            "message": body.message,
            "locale": body.locale,
            "privacy_consent": body.privacy_consent,
        },
    )
    db.commit()

    return {
        "ticket_id": ticket_id,
        "status": "received",
        "email_delivery_configured": False,
        "message": "Your support request has been recorded.",
    }
