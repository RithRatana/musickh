"""Regression tests for credit ledger validation and refund idempotency."""

import unittest
import uuid
from types import SimpleNamespace
from unittest.mock import Mock

from app.services.credits import debit_credits, refund_or_grant_credits


class CreditLedgerTests(unittest.TestCase):
    def setUp(self):
        self.user_id = uuid.uuid4()
        self.credit = SimpleNamespace(
            user_id=self.user_id,
            balance=25,
            lifetime_earned=100,
            lifetime_spent=75,
        )
        self.db = Mock()

    def test_debit_rejects_zero_or_negative_amount_without_db_access(self):
        for amount in (0, -1):
            with self.subTest(amount=amount):
                with self.assertRaisesRegex(ValueError, "positive"):
                    debit_credits(self.db, self.user_id, amount, "job_debit", "test")
        self.db.scalar.assert_not_called()
        self.db.add.assert_not_called()

    def test_debit_rejects_insufficient_balance_without_mutation(self):
        self.db.scalar.return_value = self.credit

        with self.assertRaisesRegex(ValueError, "Insufficient credits"):
            debit_credits(self.db, self.user_id, 26, "job_debit", "test")

        self.assertEqual(self.credit.balance, 25)
        self.assertEqual(self.credit.lifetime_spent, 75)
        self.db.add.assert_not_called()

    def test_existing_job_refund_is_idempotent(self):
        existing_refund = SimpleNamespace(tx_type="job_refund", reference_id="job-123")
        self.db.scalar.side_effect = [self.credit, existing_refund]

        result = refund_or_grant_credits(
            self.db,
            self.user_id,
            10,
            "job_refund",
            "cancelled job",
            "job-123",
        )

        self.assertIs(result, self.credit)
        self.assertEqual(self.credit.balance, 25)
        self.assertEqual(self.credit.lifetime_earned, 100)
        self.db.add.assert_not_called()
        self.db.flush.assert_not_called()


if __name__ == "__main__":
    unittest.main()
