import type { MutatorConfig, TelemetryPayload } from '../types/game';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function buildLocalFallbackMutator(telemetry: TelemetryPayload): MutatorConfig {
  if (!telemetry.cleared && telemetry.pings_hit >= 5) {
    return {
      callout: `Sprint ${telemetry.sprint} stalled under ${telemetry.pings_hit} distractions — mutator throttles ping flood slightly but lengthens context-switch recovery.`,
      mutator_name: 'NOTIFICATION_HANGOVER',
      ping_spawn_multiplier: 0.9,
      bug_spawn_multiplier: 1.15,
      focus_drain_multiplier: 1.15,
      context_switch_penalty_sec: 2.1,
      provider: 'client-fallback',
    };
  }
  if (telemetry.focus_remaining < 35) {
    return {
      callout: `You rushed Sprint ${telemetry.sprint} under low focus (${Math.round(telemetry.focus_remaining)}%) — Sprint ${telemetry.sprint + 1} spawns regression bugs faster.`,
      mutator_name: 'TECH_DEBT_SURGE',
      ping_spawn_multiplier: 1.1,
      bug_spawn_multiplier: 1.35,
      focus_drain_multiplier: 1.1,
      context_switch_penalty_sec: 1.8,
      provider: 'client-fallback',
    };
  }
  return {
    callout: `Clean velocity on Sprint ${telemetry.sprint}. Stakeholders noticed — Sprint ${telemetry.sprint + 1} escalates notification frequency.`,
    mutator_name: 'SCOPE_CREEP',
    ping_spawn_multiplier: 1.25,
    bug_spawn_multiplier: 1.1,
    focus_drain_multiplier: 1.05,
    context_switch_penalty_sec: 1.6,
    provider: 'client-fallback',
  };
}

export async function requestSprintAdaptation(telemetry: TelemetryPayload): Promise<MutatorConfig> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4500);

  try {
    const response = await fetch(`${API_BASE}/api/adapt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(telemetry),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = (await response.json()) as MutatorConfig;
    if (
      typeof data.callout !== 'string' ||
      typeof data.mutator_name !== 'string' ||
      typeof data.ping_spawn_multiplier !== 'number'
    ) {
      throw new Error('Invalid mutator payload');
    }
    return data;
  } catch {
    return buildLocalFallbackMutator(telemetry);
  } finally {
    window.clearTimeout(timeoutId);
  }
}
