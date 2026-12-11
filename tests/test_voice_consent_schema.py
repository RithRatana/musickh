from uuid import uuid4

from app.schemas.common import RVCConvertRequest


def test_rvc_request_requires_explicit_voice_authorization_by_default():
    request = RVCConvertRequest(source_file_id=uuid4())

    assert request.consent_confirmed is False
    assert request.original_audio_rights_confirmed is False


def test_rvc_request_accepts_explicit_voice_and_source_rights_attestations():
    request = RVCConvertRequest(
        source_file_id=uuid4(),
        consent_confirmed=True,
        original_audio_rights_confirmed=True,
    )

    assert request.consent_confirmed is True
    assert request.original_audio_rights_confirmed is True
