"""
Voice router – Speech-to-Text and Text-to-Speech endpoints.

POST /api/voice/transcribe  – audio blob → transcript text
POST /api/voice/speak       – text body → MP3 audio bytes
"""

import logging

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.api.dependencies import get_current_user
from app.db import models
from app.services import voice_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/voice", tags=["voice"])


# ── Speech-to-Text ────────────────────────────────────────────────────────────

class TranscribeResponse(BaseModel):
    transcript: str


@router.post(
    "/transcribe",
    response_model=TranscribeResponse,
    summary="Transcribe uploaded audio to text via Deepgram nova-2",
)
async def transcribe(
    file: UploadFile = File(..., description="Audio file (webm, ogg, wav, mp4)"),
    _current_user: models.User = Depends(get_current_user),
) -> TranscribeResponse:
    """
    Accepts a multipart audio upload from the browser MediaRecorder API
    and returns the Deepgram transcript.
    """
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty audio file.")

    content_type = file.content_type or "audio/webm"

    try:
        transcript = await voice_service.transcribe_audio(audio_bytes, content_type)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return TranscribeResponse(transcript=transcript)


# ── Text-to-Speech ────────────────────────────────────────────────────────────

class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)


@router.post(
    "/speak",
    summary="Synthesise speech from text via Cartesia sonic-2, returns MP3 bytes",
)
async def speak(
    body: SpeakRequest,
    _current_user: models.User = Depends(get_current_user),
) -> Response:
    """
    Accepts a text string and returns raw MP3 audio bytes from Cartesia.
    The browser can play these directly via the Web Audio API.
    """
    try:
        audio_bytes = await voice_service.synthesize_speech(body.text)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )
