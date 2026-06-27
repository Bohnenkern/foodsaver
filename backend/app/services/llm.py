"""
Modular LLM service – the single point of contact with the OpenAI API.

Public API
----------
call_llm(prompt, image_base64, model, response_format, temperature, max_tokens)
    → str (text) or dict (when structured output is requested)

Design goals
------------
- One function handles all LLM calls (text + vision).
- Callers never import `openai` directly; swap providers here if needed.
- Structured output via `response_format={"type": "json_object"}` or a
  Pydantic model class.
- All errors are wrapped in `LLMError` for uniform handling upstream.
"""

import base64
import json
import logging
from typing import Any

from openai import AsyncOpenAI, OpenAIError
from pydantic import BaseModel

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Shared async client (connection-pooled, reused across requests)
_client: AsyncOpenAI | None = None


def _get_client() -> AsyncOpenAI:
    """Return (or lazily create) the shared OpenAI async client."""
    global _client
    if _client is None:
        if not settings.OPENAI_API_KEY:
            raise LLMError("OPENAI_API_KEY is not configured.")
        _client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return _client


class LLMError(Exception):
    """Raised when the LLM call fails for any reason."""


def _build_user_message(
    prompt: str, image_base64: str | None, image_media_type: str
) -> dict[str, Any]:
    """
    Build the user message payload.
    Includes an image part when image_base64 is provided.
    """
    if image_base64:
        return {
            "role": "user",
            "content": [
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{image_media_type};base64,{image_base64}",
                        "detail": "high",
                    },
                },
                {"type": "text", "text": prompt},
            ],
        }
    return {"role": "user", "content": prompt}


async def call_llm(
    prompt: str,
    *,
    system_prompt: str = "You are a helpful assistant.",
    image_base64: str | None = None,
    image_media_type: str = "image/jpeg",
    model: str | None = None,
    response_format: type[BaseModel] | dict[str, Any] | None = None,
    temperature: float = 0.2,
    max_tokens: int = 2048,
) -> str | dict[str, Any]:
    """
    Send a prompt (optionally with an image) to the OpenAI API.

    Parameters
    ----------
    prompt : str
        The user-facing instruction.
    system_prompt : str
        System instruction prepended to every call.
    image_base64 : str | None
        Base64-encoded image bytes. When provided the vision-capable model is used.
    image_media_type : str
        MIME type of the image, e.g. "image/jpeg" or "image/png".
    model : str | None
        Override the default model. Falls back to settings.OPENAI_VISION_MODEL
        when an image is provided, or settings.OPENAI_DEFAULT_MODEL otherwise.
    response_format : type[BaseModel] | dict | None
        - Pass a Pydantic model class → uses OpenAI structured output (beta).
        - Pass {"type": "json_object"} → enables JSON mode.
        - None → plain text response.
    temperature : float
        Sampling temperature (0 = deterministic).
    max_tokens : int
        Maximum tokens in the completion.

    Returns
    -------
    str
        Plain text when response_format is None.
    dict
        Parsed JSON dict when response_format is set.

    Raises
    ------
    LLMError
        On any OpenAI or parsing error.
    """
    effective_model = model or (
        settings.OPENAI_VISION_MODEL if image_base64 else settings.OPENAI_DEFAULT_MODEL
    )

    messages = [
        {"role": "system", "content": system_prompt},
        _build_user_message(prompt, image_base64, image_media_type),
    ]

    logger.debug(
        "LLM call | model=%s | vision=%s | temp=%.2f",
        effective_model,
        bool(image_base64),
        temperature,
    )

    try:
        client = _get_client()

        # ── Structured output (Pydantic model) ───────────────────────────────
        if isinstance(response_format, type) and issubclass(response_format, BaseModel):
            response = await client.beta.chat.completions.parse(
                model=effective_model,
                messages=messages,  # type: ignore[arg-type]
                response_format=response_format,
                temperature=temperature,
                max_tokens=max_tokens,
            )
            parsed = response.choices[0].message.parsed
            return parsed.model_dump() if parsed else {}

        # ── JSON mode ────────────────────────────────────────────────────────
        if isinstance(response_format, dict) and response_format.get("type") == "json_object":
            response = await client.chat.completions.create(
                model=effective_model,
                messages=messages,  # type: ignore[arg-type]
                response_format={"type": "json_object"},
                temperature=temperature,
                max_tokens=max_tokens,
            )
            content = response.choices[0].message.content or "{}"
            try:
                return json.loads(content)
            except json.JSONDecodeError as exc:
                raise LLMError(f"LLM returned invalid JSON: {exc}") from exc

        # ── Plain text ───────────────────────────────────────────────────────
        response = await client.chat.completions.create(
            model=effective_model,
            messages=messages,  # type: ignore[arg-type]
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content or ""

    except LLMError:
        raise
    except OpenAIError as exc:
        logger.error("OpenAI API error: %s", exc)
        raise LLMError(f"OpenAI API error: {exc}") from exc
    except Exception as exc:
        logger.exception("Unexpected error during LLM call")
        raise LLMError(f"Unexpected error: {exc}") from exc


def encode_image_to_base64(image_bytes: bytes) -> str:
    """Utility: encode raw image bytes to a base64 string."""
    return base64.b64encode(image_bytes).decode("utf-8")
