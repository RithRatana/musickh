"""Atomic credit reservation, debit, and refund ledger service."""

from __future__ import annotations

import uuid
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.all_models import Credit, CreditTransaction


def debit_credits(
    db: Session,
    user_id: uuid.UUID,
    amount: int,
    tx_type: str,
    description: str,
    reference_id: str | None = None,
) -> Credit:
    if amount <= 0:
        raise ValueError("Debit amount must be positive.")
    credit = db.scalar(select(Credit).where(Credit.user_id == user_id).with_for_update())
    if credit is None:
        raise ValueError("Credit account not found.")
    if credit.balance < amount:
        raise ValueError("Insufficient credits.")
    credit.balance -= amount
    credit.lifetime_spent += amount
    db.add(
        CreditTransaction(
            user_id=user_id,
            amount=-amount,
            balance_after=credit.balance,
            tx_type=tx_type,
            reference_id=reference_id,
            description=description,
        )
    )
    return credit


def refund_or_grant_credits(
    db: Session,
    user_id: uuid.UUID,
    amount: int,
    tx_type: str,
    description: str,
    reference_id: str | None = None,
) -> Credit:
    if amount <= 0:
        raise ValueError("Credit amount must be positive.")
    # Serialize refunds per account, then enforce idempotency by job reference.
    credit = db.scalar(select(Credit).where(Credit.user_id == user_id).with_for_update())
    if credit is None:
        credit = Credit(user_id=user_id, balance=0, lifetime_earned=0, lifetime_spent=0)
        db.add(credit)
        db.flush()
    if tx_type == "job_refund" and reference_id:
        existing_refund = db.scalar(
            select(CreditTransaction).where(
                CreditTransaction.tx_type == tx_type,
                CreditTransaction.reference_id == reference_id,
            )
        )
        if existing_refund is not None:
            return credit
    credit.balance += amount
    credit.lifetime_earned += amount
    db.add(
        CreditTransaction(
            user_id=user_id,
            amount=amount,
            balance_after=credit.balance,
            tx_type=tx_type,
            reference_id=reference_id,
            description=description,
        )
    )
    return credit
