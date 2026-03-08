"""
Simple TTL-based LRU cache for API responses.
"""
import time
from typing import Any, Optional


class TTLCache:
    def __init__(self, ttl_seconds: int = 3600, max_size: int = 256):
        self._cache: dict[str, tuple[Any, float]] = {}
        self._ttl = ttl_seconds
        self._max_size = max_size

    def get(self, key: str) -> Optional[Any]:
        if key in self._cache:
            value, expiry = self._cache[key]
            if time.time() < expiry:
                return value
            del self._cache[key]
        return None

    def set(self, key: str, value: Any) -> None:
        if len(self._cache) >= self._max_size:
            # Evict oldest entry
            oldest = min(self._cache, key=lambda k: self._cache[k][1])
            del self._cache[oldest]
        self._cache[key] = (value, time.time() + self._ttl)

    def clear(self) -> None:
        self._cache.clear()
