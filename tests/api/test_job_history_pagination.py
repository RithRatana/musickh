"""Regression tests for bounded Studio job history pagination."""

from app.main import app


def test_job_history_limit_has_safe_bounds_in_openapi():
    operation = app.openapi()["paths"]["/api/v1/jobs/history"]["get"]
    limit = next(parameter for parameter in operation["parameters"] if parameter["name"] == "limit")

    assert limit["schema"]["default"] == 50
    assert limit["schema"]["minimum"] == 1
    assert limit["schema"]["maximum"] == 100
