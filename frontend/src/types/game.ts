export type GamePhase = 'title' | 'playing' | 'transition';

export interface TelemetryPayload {
  sprint: number;
  cleared: boolean;
  ship_progress: number;
  focus_remaining: number;
  pings_hit: number;
  bugs_hit: number;
  deep_focus_uses: number;
  avg_move_speed: number;
}

export interface MutatorConfig {
  callout: string;
  mutator_name: string;
  ping_spawn_multiplier: number;
  bug_spawn_multiplier: number;
  focus_drain_multiplier: number;
  context_switch_penalty_sec: number;
  provider: string;
}

export interface HudSnapshot {
  sprint: number;
  timeRemaining: number;
  shipProgress: number;
  focus: number;
  pingsHit: number;
  bugsHit: number;
  deepFocusUses: number;
  deepFocusCooldown: number;
  contextSwitchRemaining: number;
  activeMutator: MutatorConfig;
}

export type PingFlavor = 'discord' | 'slack' | 'whatsapp';

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trail: Array<{ x: number; y: number }>;
}

export interface CodeTaskNode {
  id: number;
  x: number;
  y: number;
  radius: number;
  captureRadius: number;
  progress: number; // 0 to 1
  label: string;
  pulsePhase: number;
}

export interface NotificationPing {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  flavor: PingFlavor;
  warmup: number; // > 0 means telegraphing before active
  ttl: number;
  chasing: boolean;
}

export interface RegressionBug {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  warmup: number;
  ttl: number;
  wobblePhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface PulseRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export const DEFAULT_MUTATOR: MutatorConfig = {
  callout: 'Baseline sprint initialized. Ship 100% before the 60s clock expires.',
  mutator_name: 'BASELINE_SPRINT',
  ping_spawn_multiplier: 1.0,
  bug_spawn_multiplier: 1.0,
  focus_drain_multiplier: 1.0,
  context_switch_penalty_sec: 1.6,
  provider: 'local-init',
};
