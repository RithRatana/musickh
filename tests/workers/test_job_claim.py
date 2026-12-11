import sys
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.models.all_models import GenerationJob
from apps.workers.worker_runner import _claim_job


class ClaimJobTests(unittest.TestCase):
    def setUp(self):
        self.job_id = str(uuid.uuid4())
        self.job = SimpleNamespace(id=uuid.UUID(self.job_id), status="processing")
        self.db = Mock()
        self.db.get.return_value = self.job

    def test_claim_commits_only_when_atomic_update_wins(self):
        self.db.execute.return_value = SimpleNamespace(rowcount=1)

        result = _claim_job(self.db, GenerationJob, self.job_id, progress=15)

        self.assertIs(result, self.job)
        self.db.commit.assert_called_once_with()
        self.db.rollback.assert_not_called()
        self.db.get.assert_called_once_with(GenerationJob, uuid.UUID(self.job_id))
        statement = self.db.execute.call_args.args[0]
        compiled = str(statement.compile(compile_kwargs={"literal_binds": True}))
        self.assertIn("status = 'queued'", compiled)
        self.assertIn("status='processing'", compiled)
        self.assertIn("progress=15", compiled)

    def test_duplicate_delivery_rolls_back_and_does_not_load_job(self):
        self.db.execute.return_value = SimpleNamespace(rowcount=0)

        result = _claim_job(self.db, GenerationJob, self.job_id)

        self.assertIsNone(result)
        self.db.rollback.assert_called_once_with()
        self.db.commit.assert_not_called()
        self.db.get.assert_not_called()


if __name__ == "__main__":
    unittest.main()
