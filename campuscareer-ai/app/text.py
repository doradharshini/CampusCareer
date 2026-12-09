"""Tiny text helpers shared by the offline (no-LLM) features."""

import re

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "for", "from", "how", "i", "if", "in", "is",
    "it", "me", "my", "of", "on", "or", "our", "should", "so", "that", "the", "their", "this", "to", "was", "we",
    "what", "when", "where", "which", "who", "why", "will", "with", "you", "your", "about", "into", "than", "then",
    "there", "these", "they", "them", "has", "have", "had", "not", "no", "yes", "any", "all", "also", "per",
}

_WORD = re.compile(r"[a-z0-9][a-z0-9+#.]*[a-z0-9+#]|[a-z0-9]")


def normalise_token(token: str) -> str:
    """Very light stemming so 'internships' and 'internship' become the same token."""
    for suffix in ("ies", "ing", "es", "ed", "s"):
        if len(token) > len(suffix) + 3 and token.endswith(suffix):
            return token[: -len(suffix)] + ("y" if suffix == "ies" else "")
    return token


def tokens(text: str) -> list[str]:
    """Lower-case words without stopwords: 'How do I apply for Internships?' -> ['apply', 'internship']."""
    return [normalise_token(t) for t in _WORD.findall(text.lower()) if t not in STOPWORDS]


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n\s*\n", text)
    return [p.strip() for p in parts if len(p.strip()) > 20]
