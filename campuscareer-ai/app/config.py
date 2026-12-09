"""Settings read from environment variables (the Python version of application.yml)."""

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    # Shared secret: the backend sends it in X-Internal-Token. Anyone without it gets 401.
    internal_token: str
    # "auto" = use Claude if credentials are present, otherwise offline heuristics.
    # "claude" = always try Claude. "offline" = never call an LLM (free, deterministic, good for tests).
    ai_mode: str
    claude_model: str
    embedding_dim: int

    @property
    def claude_enabled(self) -> bool:
        if self.ai_mode == "offline":
            return False
        if self.ai_mode == "claude":
            return True
        # auto: an API key, an auth token, or a profile saved by `ant auth login` (the SDK reads all of these)
        if any(os.getenv(name) for name in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE")):
            return True
        return (Path.home() / ".config" / "anthropic").is_dir()

    @property
    def mode_name(self) -> str:
        return "claude" if self.claude_enabled else "offline"


@lru_cache
def get_settings() -> Settings:
    return Settings(
        internal_token=os.getenv("AI_INTERNAL_TOKEN", "local-dev-internal-token"),
        ai_mode=os.getenv("AI_MODE", "auto").lower(),
        claude_model=os.getenv("CLAUDE_MODEL", "claude-opus-5-5"),
        embedding_dim=int(os.getenv("EMBEDDING_DIM", "384")),
    )
