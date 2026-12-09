"""
The only file that talks to Claude. Features call `generate_json(...)` and get a Python dict back.

Choices explained:
- Structured outputs (output_config.format = JSON schema): Claude must reply with JSON matching our schema,
  so we never have to "find the JSON inside the text".
- effort: how hard the model thinks. "low" for simple extraction and drafting, "medium" for answering questions.
- Server-side fallbacks (beta): if a request is declined by a safety classifier, the API retries it on a
  fallback model inside the same call. We still check stop_reason == "refusal" for the case where all refuse.
- The SDK already retries rate limits and network blips (max_retries=2), so there is no retry loop here.
"""

import json
import logging
from functools import lru_cache

import anthropic

from .config import get_settings

log = logging.getLogger(__name__)

FALLBACK_BETA = "server-side-fallback-2026-07-01"


class LlmError(Exception):
    """Claude could not give a usable answer. Callers fall back to the offline version."""


@lru_cache
def _client() -> anthropic.Anthropic:
    # Credentials come from ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile.
    return anthropic.Anthropic(timeout=45.0, max_retries=2)


def generate_json(*, system: str, user: str, schema: dict, effort: str = "low", max_tokens: int = 16000) -> dict:
    settings = get_settings()
    try:
        response = _client().beta.messages.create(
            model=settings.claude_model,
            max_tokens=max_tokens,
            betas=[FALLBACK_BETA],
            fallbacks="default",
            system=system,
            messages=[{"role": "user", "content": user}],
            output_config={"effort": effort, "format": {"type": "json_schema", "schema": schema}},
        )
    except anthropic.AuthenticationError as exc:
        raise LlmError("Claude credentials are missing or invalid") from exc
    except anthropic.RateLimitError as exc:
        raise LlmError("Claude rate limit reached") from exc
    except anthropic.APIStatusError as exc:
        raise LlmError(f"Claude API error {exc.status_code}: {exc.message}") from exc
    except anthropic.APIConnectionError as exc:
        raise LlmError("Cannot reach the Claude API") from exc

    if response.stop_reason == "refusal":
        raise LlmError("Claude declined this request")
    if response.stop_reason == "max_tokens":
        raise LlmError("Claude reply was cut off (max_tokens)")
    text = next((block.text for block in response.content if block.type == "text"), None)
    if text is None:
        raise LlmError("Claude reply had no text")
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise LlmError("Claude reply was not valid JSON") from exc
