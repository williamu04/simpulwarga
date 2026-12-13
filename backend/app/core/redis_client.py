"""Async Redis client and isolated Official vs Simulation state helpers."""

import json
from typing import Any, Optional

import redis.asyncio as aioredis

from app.core.config import get_settings

OFFICIAL_STATE_KEY = "simpulwarga:state:official"
SIMULATION_STATE_KEY = "simpulwarga:state:simulation"

_redis_client: Optional[aioredis.Redis] = None


def get_redis() -> aioredis.Redis:
    global _redis_client
    if _redis_client is None:
        settings = get_settings()
        _redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis_client


async def close_redis() -> None:
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


async def cache_get_json(key: str) -> Optional[Any]:
    raw = await get_redis().get(key)
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


async def cache_set_json(key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
    payload = json.dumps(value, default=str)
    if ttl_seconds:
        await get_redis().set(key, payload, ex=ttl_seconds)
    else:
        await get_redis().set(key, payload)
