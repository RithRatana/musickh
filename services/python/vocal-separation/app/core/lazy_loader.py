"""Lazy model registry: never loads all AI models into memory simultaneously."""

from __future__ import annotations

import threading
import time
from typing import Any, Callable


class LazyModelRegistry:
    """Thread-safe lazy loader with single-active-model eviction and idle tracking."""

    def __init__(self, max_loaded_models: int = 1, idle_unload_seconds: int = 600) -> None:
        self._lock = threading.Lock()
        self._models: dict[str, Any] = {}
        self._last_used: dict[str, float] = {}
        self._max_loaded = max(1, max_loaded_models)
        self._idle_unload_seconds = idle_unload_seconds

    def get_or_load(self, model_id: str, loader: Callable[[], Any]) -> Any:
        with self._lock:
            now = time.monotonic()
            self._evict_idle_locked(now)
            if model_id in self._models:
                self._last_used[model_id] = now
                return self._models[model_id]
            while len(self._models) >= self._max_loaded:
                oldest = min(self._last_used, key=self._last_used.get)  # type: ignore[arg-type]
                self._models.pop(oldest, None)
                self._last_used.pop(oldest, None)
            instance = loader()
            self._models[model_id] = instance
            self._last_used[model_id] = now
            return instance

    def unload(self, model_id: str) -> bool:
        with self._lock:
            existed = model_id in self._models
            self._models.pop(model_id, None)
            self._last_used.pop(model_id, None)
            return existed

    def loaded_models(self) -> list[str]:
        with self._lock:
            return list(self._models.keys())

    def _evict_idle_locked(self, now: float) -> None:
        expired = [k for k, ts in self._last_used.items() if (now - ts) > self._idle_unload_seconds]
        for k in expired:
            self._models.pop(k, None)
            self._last_used.pop(k, None)
