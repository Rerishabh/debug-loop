import json
import os
import re
from collections import OrderedDict
from typing import Any

import httpx

from schemas import MutatorOutput, TelemetryInput

GROQ_MODELS = [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
]
GEMINI_MODEL = "gemini-2.5-flash"
HTTP_TIMEOUT_SEC = 4.0
MAX_CACHE_SIZE = 256

# In-memory LRU-style cache keyed by normalized telemetry signature
_ADAPT_CACHE: OrderedDict[tuple[Any, ...], MutatorOutput] = OrderedDict()


def _telemetry_signature(t: TelemetryInput) -> tuple[Any, ...]:
    return (
        t.sprint,
        t.cleared,
        round(t.ship_progress / 5) * 5,
        round(t.focus_remaining / 5) * 5,
        t.pings_hit,
        t.bugs_hit,
        t.deep_focus_uses,
        round(t.avg_move_speed / 25) * 25,
    )


def _clamp(value: float, low: float, high: float) -> float:
    return round(max(low, min(high, float(value))), 2)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        text = text[start : end + 1]
    return json.loads(text)


def _build_prompt(t: TelemetryInput) -> str:
    return (
        "You are the AI Game Master for DEBUG LOOP, a 2D developer arcade game.\n"
        "Analyze the player's sprint telemetry and return ONLY a single JSON object with these exact keys:\n"
        "callout (concise 1-sentence tactical roast/observation referencing their behavior and the next sprint),\n"
        "mutator_name (UPPER_SNAKE_CASE, e.g. TECH_DEBT_SURGE),\n"
        "ping_spawn_multiplier (float 0.75 to 1.65),\n"
        "bug_spawn_multiplier (float 0.75 to 1.65),\n"
        "focus_drain_multiplier (float 0.80 to 1.50),\n"
        "context_switch_penalty_sec (float 1.0 to 2.6).\n\n"
        f"Telemetry: {t.model_dump_json()}"
    )


def _validate_ai_payload(data: dict[str, Any], provider: str) -> MutatorOutput:
    mutator_name = str(data.get("mutator_name", "ADAPTIVE_SPRINT")).strip().upper().replace(" ", "_")
    callout = str(data.get("callout", "Sprint telemetry logged. Next sprint calibrated.")).strip()
    return MutatorOutput(
        callout=callout[:240],
        mutator_name=mutator_name[:48] or "ADAPTIVE_SPRINT",
        ping_spawn_multiplier=_clamp(data.get("ping_spawn_multiplier", 1.0), 0.65, 1.85),
        bug_spawn_multiplier=_clamp(data.get("bug_spawn_multiplier", 1.0), 0.65, 1.85),
        focus_drain_multiplier=_clamp(data.get("focus_drain_multiplier", 1.0), 0.7, 1.75),
        context_switch_penalty_sec=_clamp(data.get("context_switch_penalty_sec", 1.6), 0.8, 3.0),
        provider=provider,
    )


async def _call_groq(client: httpx.AsyncClient, api_key: str, model: str, prompt: str) -> MutatorOutput:
    response = await client.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": model,
            "temperature": 0.4,
            "max_tokens": 220,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "Return strict JSON only."},
                {"role": "user", "content": prompt},
            ],
        },
    )
    response.raise_for_status()
    payload = response.json()
    content = payload["choices"][0]["message"]["content"]
    parsed = _extract_json_object(content)
    return _validate_ai_payload(parsed, provider=f"groq:{model}")


async def _call_gemini(client: httpx.AsyncClient, api_key: str, prompt: str) -> MutatorOutput:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    response = await client.post(
        url,
        params={"key": api_key},
        headers={"Content-Type": "application/json"},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": 220,
                "responseMimeType": "application/json",
            },
        },
    )
    response.raise_for_status()
    payload = response.json()
    content = payload["candidates"][0]["content"]["parts"][0]["text"]
    parsed = _extract_json_object(content)
    return _validate_ai_payload(parsed, provider=f"gemini:{GEMINI_MODEL}")


def deterministic_fallback(t: TelemetryInput) -> MutatorOutput:
    next_sprint = t.sprint + 1

    if t.focus_remaining < 35 and t.cleared:
        return MutatorOutput(
            callout=f"You rushed under low focus ({int(t.focus_remaining)}%) — Sprint {next_sprint} spawns regression bugs faster.",
            mutator_name="TECH_DEBT_SURGE",
            ping_spawn_multiplier=_clamp(1.05 + t.sprint * 0.04, 0.75, 1.65),
            bug_spawn_multiplier=_clamp(1.35 + t.sprint * 0.05, 0.75, 1.75),
            focus_drain_multiplier=1.15,
            context_switch_penalty_sec=1.8,
            provider="deterministic-fallback",
        )

    if t.pings_hit >= 5:
        return MutatorOutput(
            callout=f"Caught {t.pings_hit} notification pings in Sprint {t.sprint} — context-switch penalties intensify in Sprint {next_sprint}.",
            mutator_name="SLACK_STORM",
            ping_spawn_multiplier=_clamp(1.25 + t.sprint * 0.04, 0.75, 1.7),
            bug_spawn_multiplier=1.1,
            focus_drain_multiplier=1.2,
            context_switch_penalty_sec=_clamp(2.1 + t.sprint * 0.05, 1.0, 2.7),
            provider="deterministic-fallback",
        )

    if t.bugs_hit >= 3 or not t.cleared:
        return MutatorOutput(
            callout=f"Sprint {t.sprint} hit {t.bugs_hit} regressions ({int(t.ship_progress)}% shipped) — easing ping noise so you can stabilize.",
            mutator_name="HOTFIX_TRIAGE",
            ping_spawn_multiplier=0.88,
            bug_spawn_multiplier=1.15,
            focus_drain_multiplier=0.95,
            context_switch_penalty_sec=1.5,
            provider="deterministic-fallback",
        )

    if t.deep_focus_uses == 0 and t.cleared:
        return MutatorOutput(
            callout=f"Zero Deep Focus pulses used in Sprint {t.sprint} — Sprint {next_sprint} floods the arena with pings to test your Spacebar.",
            mutator_name="INBOX_OVERLOAD",
            ping_spawn_multiplier=_clamp(1.35 + t.sprint * 0.05, 0.75, 1.75),
            bug_spawn_multiplier=1.05,
            focus_drain_multiplier=1.1,
            context_switch_penalty_sec=1.7,
            provider="deterministic-fallback",
        )

    return MutatorOutput(
        callout=f"Clean delivery on Sprint {t.sprint}. Escalating Sprint {next_sprint} velocity across pings and regressions.",
        mutator_name="CRUNCH_MODE",
        ping_spawn_multiplier=_clamp(1.15 + t.sprint * 0.05, 0.75, 1.75),
        bug_spawn_multiplier=_clamp(1.15 + t.sprint * 0.05, 0.75, 1.75),
        focus_drain_multiplier=1.05,
        context_switch_penalty_sec=1.6,
        provider="deterministic-fallback",
    )


async def adapt_sprint(telemetry: TelemetryInput) -> MutatorOutput:
    sig = _telemetry_signature(telemetry)
    if sig in _ADAPT_CACHE:
        _ADAPT_CACHE.move_to_end(sig)
        return _ADAPT_CACHE[sig]

    prompt = _build_prompt(telemetry)
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()

    result: MutatorOutput | None = None

    if groq_key or gemini_key:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SEC) as client:
            if groq_key:
                for model in GROQ_MODELS:
                    try:
                        result = await _call_groq(client, groq_key, model, prompt)
                        break
                    except Exception:
                        continue

            if result is None and gemini_key:
                try:
                    result = await _call_gemini(client, gemini_key, prompt)
                except Exception:
                    result = None

    if result is None:
        result = deterministic_fallback(telemetry)

    _ADAPT_CACHE[sig] = result
    if len(_ADAPT_CACHE) > MAX_CACHE_SIZE:
        _ADAPT_CACHE.popitem(last=False)

    return result
