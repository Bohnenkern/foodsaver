"""
Voice service – Speech-to-Text (Deepgram) and Text-to-Speech (Cartesia).

Public API
----------
transcribe_audio(audio_bytes, content_type) -> str
    Convert raw microphone audio to a transcript string via Deepgram nova-2.

synthesize_speech(text) -> bytes
    Convert text to MP3 audio bytes via Cartesia sonic-2.
"""

import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_HTTP_TIMEOUT = 20.0  # seconds – TTS can take a moment

# ── Deepgram ──────────────────────────────────────────────────────────────────

DEEPGRAM_LISTEN_URL = "https://api.deepgram.com/v1/listen"


async def transcribe_audio(audio_bytes: bytes, content_type: str = "audio/webm") -> str:
    """
    Send raw audio bytes to Deepgram Nova-2 and return the transcript string.

    Parameters
    ----------
    audio_bytes : bytes
        Raw audio captured by the browser (typically audio/webm;codecs=opus).
    content_type : str
        MIME type of the audio (forwarded to Deepgram).

    Returns
    -------
    str
        The transcribed text, or an empty string if nothing was detected.

    Raises
    ------
    RuntimeError
        On Deepgram API errors or missing API key.
    """
    settings = get_settings()
    if not settings.DEEPGRAM_API_KEY:
        raise RuntimeError("DEEPGRAM_API_KEY is not configured.")

    params = {
        "model": settings.DEEPGRAM_STT_MODEL,
        "smart_format": "true",
        "language": "de",        # user likely speaks German
        "detect_language": "true",  # fall back to auto-detect if needed
    }

    headers = {
        "Authorization": f"Token {settings.DEEPGRAM_API_KEY}",
        "Content-Type": content_type,
    }

    async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
        resp = await client.post(
            DEEPGRAM_LISTEN_URL,
            content=audio_bytes,
            headers=headers,
            params=params,
        )

    if resp.status_code != 200:
        logger.error("Deepgram error: %s %s", resp.status_code, resp.text[:400])
        raise RuntimeError(f"Deepgram returned HTTP {resp.status_code}")

    data = resp.json()
    try:
        transcript = (
            data["results"]["channels"][0]["alternatives"][0]["transcript"]
        )
    except (KeyError, IndexError):
        logger.warning("Deepgram response has no transcript: %s", data)
        return ""

    logger.info("Deepgram transcript: %r", transcript)
    return transcript.strip()


# ── Cartesia ──────────────────────────────────────────────────────────────────

CARTESIA_TTS_URL = "https://api.cartesia.ai/tts/bytes"
CARTESIA_VERSION = "2024-06-10"


async def synthesize_speech(text: str) -> bytes:
    """
    Convert text to MP3 audio bytes using Cartesia sonic-2.

    Parameters
    ----------
    text : str
        The text to speak aloud.

    Returns
    -------
    bytes
        Raw MP3 audio data ready for the browser.

    Raises
    ------
    RuntimeError
        On Cartesia API errors or missing API key.
    """
    settings = get_settings()
    if not settings.CARTESIA_API_KEY:
        raise RuntimeError("CARTESIA_API_KEY is not configured.")

    payload = {
        "model_id": settings.CARTESIA_TTS_MODEL,
        "transcript": text,
        "voice": {
            "mode": "id",
            "id": settings.CARTESIA_VOICE_ID,
        },
        "output_format": {
            "container": "mp3",
            "bit_rate": 128000,
            "sample_rate": 44100,
        },
    }

    headers = {
        "X-API-Key": settings.CARTESIA_API_KEY,
        "Cartesia-Version": CARTESIA_VERSION,
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
        resp = await client.post(CARTESIA_TTS_URL, json=payload, headers=headers)

    if resp.status_code != 200:
        logger.error("Cartesia error: %s %s", resp.status_code, resp.text[:400])
        raise RuntimeError(f"Cartesia returned HTTP {resp.status_code}")

    return resp.content
