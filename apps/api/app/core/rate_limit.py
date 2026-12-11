"""Sliding-window rate limiter with Redis-backed distributed enforcement.

The local fallback is retained for development and tests. Production callers should
supply a Redis client; Redis failures are surfaced to the caller so middleware can
apply an explicit availability policy instead of silently weakening enforcement.
"""

from __future__ import annotations

import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple


class RateLimiterUnavailable(RuntimeError):
    """Raised when distributed rate limiting is unavailable."""


class RateLimiter:
    def __init__(self, redis_client=None, *, fail_closed: bool = False) -> None:
        self._redis = redis_client
        self._fail_closed = fail_closed
        self._local: Dict[str, Deque[float]] = defaultdict(deque)

    def check(\n        self,\n        key: str,\n        limit: int,\n        window_seconds: int,\n        *,\n        fail_closed: bool | None = None,\n    ) -> Tuple[bool, int]:\n        should_fail_closed = self._fail_closed if fail_closed is None else fail_closed\n        now = time.time()
        if self._redis is not None:
            try:
                pipe = self._redis.pipeline()
                pipe.zremrangebyscore(key, 0, now - window_seconds)
                pipe.zadd(key, {f"{now}:{time.time_ns()}": now})
                pipe.zcard(key)
                pipe.expire(key, window_seconds)
                _, _, count, _ = pipe.execute()
                remaining = max(0, limit - int(count))
                return int(count) <= limit, remaining
            except Exception as exc:
                if should_fail_closed:
                    raise RateLimiterUnavailable(
                        "Distributed rate limiting is temporarily unavailable."
                    ) from exc

        elif self._fail_closed:
            raise RateLimiterUnavailable(
                "Distributed rate limiting is not configured."
            )

        bucket = self._local[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            return False, 0
        bucket.append(now)
        return True, max(0, limit - len(bucket))
