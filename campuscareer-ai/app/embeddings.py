"""
Embeddings: turn text into a fixed-length list of numbers, so that similar texts get similar numbers.

Default provider: "hashing" (feature hashing). Each word and word pair is hashed to one of 384 slots and counted.
Two texts that share words light up the same slots, so their vectors point in a similar direction.
It is free, instant, needs no download and gives the same output every time (good for tests),
but it only understands shared WORDS, not meaning ("car" and "automobile" do not match).

Optional provider: "fastembed" (a real neural embedding model, BAAI/bge-small-en-v1.5, 384 numbers).
Install with `pip install fastembed` and set EMBEDDING_PROVIDER=fastembed. Same dimension, so nothing else changes,
but existing knowledge chunks must be re-indexed (admin "Reindex" button) because the numbers mean different things.
"""

import hashlib
import logging
import math
import os
from typing import Protocol

from .text import tokens

log = logging.getLogger(__name__)


class Embedder(Protocol):
    name: str
    dim: int

    def embed(self, texts: list[str]) -> list[list[float]]: ...


class HashingEmbedder:
    name = "hashing"

    def __init__(self, dim: int = 384):
        self.dim = dim

    def _slot(self, feature: str) -> tuple[int, float]:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        value = int.from_bytes(digest, "little")
        index = value % self.dim
        sign = 1.0 if (value >> 63) & 1 else -1.0  # random +/- spreads collisions out instead of piling them up
        return index, sign

    def embed_one(self, text: str) -> list[float]:
        words = tokens(text)
        features = [(w, 1.0) for w in words] + [(f"{a}_{b}", 0.5) for a, b in zip(words, words[1:])]
        vector = [0.0] * self.dim
        for feature, weight in features:
            index, sign = self._slot(feature)
            vector[index] += sign * weight
        # Normalise to length 1, so long and short texts are compared fairly (cosine = dot product).
        norm = math.sqrt(sum(v * v for v in vector))
        return [round(v / norm, 6) for v in vector] if norm > 0 else vector

    def embed(self, texts: list[str]) -> list[list[float]]:
        return [self.embed_one(t) for t in texts]


class FastEmbedEmbedder:
    name = "fastembed"
    dim = 384

    def __init__(self):
        from fastembed import TextEmbedding  # imported only if chosen; it is an optional dependency

        self._model = TextEmbedding("BAAI/bge-small-en-v1.5")

    def embed(self, texts: list[str]) -> list[list[float]]:
        return [[float(x) for x in v] for v in self._model.embed(texts)]


def create_embedder(dim: int) -> Embedder:
    if os.getenv("EMBEDDING_PROVIDER", "hashing").lower() == "fastembed":
        try:
            return FastEmbedEmbedder()
        except Exception as exc:  # missing package or model download failed
            log.warning("fastembed unavailable (%s); falling back to hashing embeddings", exc)
    return HashingEmbedder(dim)
