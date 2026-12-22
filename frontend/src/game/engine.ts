import type {
  CodeTaskNode,
  FloatingText,
  HudSnapshot,
  MutatorConfig,
  NotificationPing,
  Particle,
  PingFlavor,
  PlayerState,
  PulseRing,
  RegressionBug,
  TelemetryPayload,
} from '../types/game';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 580;
const SPRINT_DURATION_SEC = 60;
const BASE_PLAYER_SPEED = 275;
const DEEP_FOCUS_COST = 18;
const DEEP_FOCUS_COOLDOWN = 1.15;
const DEEP_FOCUS_RADIUS = 178;

const TASK_LABELS = [
  'auth.ts',
  'api.py',
  'cache.rs',
  'schema.sql',
  'tests.spec',
  'deploy.yml',
  'worker.ts',
  'router.py',
];

const PING_FLAVORS: Array<{ flavor: PingFlavor; color: string; badge: string }> = [
  { flavor: 'discord', color: '#E09F3E', badge: '@' },
  { flavor: 'slack', color: '#D48C32', badge: '#' },
  { flavor: 'whatsapp', color: '#E9C46A', badge: '!' },
];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSprintEnd: (telemetry: TelemetryPayload) => void;
}

export class DebugLoopEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private running = false;
  private hudSyncTimer = 0;

  private keys = new Set<string>();
  private nextEntityId = 1;

  // Sprint state
  private sprint = 1;
  private mutator: MutatorConfig;
  private timeRemaining = SPRINT_DURATION_SEC;
  private shipProgress = 0;
  private focus = 100;
  private pingsHit = 0;
  private bugsHit = 0;
  private deepFocusUses = 0;
  private deepFocusCooldown = 0;
  private contextSwitchTimer = 0;
  private speedAccum = 0;
  private elapsedSprintTime = 0;
  private screenShake = 0;

  // Spawners
  private pingSpawnTimer = 0.8;
  private bugSpawnTimer = 2.4;

  // Entities
  private player: PlayerState;
  private tasks: CodeTaskNode[] = [];
  private pings: NotificationPing[] = [];
  private bugs: RegressionBug[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private pulseRings: PulseRing[] = [];

  constructor(canvas: HTMLCanvasElement, mutator: MutatorConfig, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.mutator = mutator;
    this.callbacks = callbacks;
    this.player = this.createInitialPlayer();
    this.setupCanvasResolution();
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 14,
      trail: [],
    };
  }

  public setupCanvasResolution(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = ARENA_WIDTH * dpr;
    this.canvas.height = ARENA_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public startSprint(sprintNumber: number, mutator: MutatorConfig): void {
    this.sprint = sprintNumber;
    this.mutator = mutator;
    this.timeRemaining = SPRINT_DURATION_SEC;
    this.shipProgress = 0;
    this.focus = 100;
    this.pingsHit = 0;
    this.bugsHit = 0;
    this.deepFocusUses = 0;
    this.deepFocusCooldown = 0;
    this.contextSwitchTimer = 0;
    this.speedAccum = 0;
    this.elapsedSprintTime = 0;
    this.screenShake = 0;
    this.pingSpawnTimer = 0.7;
    this.bugSpawnTimer = 2.2;

    this.player = this.createInitialPlayer();
    this.tasks = [];
    this.pings = [];
    this.bugs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.pulseRings = [];
    this.keys.clear();

    for (let i = 0; i < 4; i++) {
      this.spawnCodeTask();
    }

    this.running = true;
    this.lastTimestamp = performance.now();
    this.emitHud();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
  }

  public handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'Space' && !e.repeat) {
      this.triggerDeepFocus();
    }
    this.keys.add(code);
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private triggerDeepFocus(): void {
    if (this.deepFocusCooldown > 0 || this.focus < DEEP_FOCUS_COST) {
      if (this.focus < DEEP_FOCUS_COST) {
        this.addFloatingText(this.player.x, this.player.y - 24, 'LOW FOCUS', '#E09F3E');
      }
      return;
    }

    this.focus = Math.max(0, this.focus - DEEP_FOCUS_COST);
    this.deepFocusCooldown = DEEP_FOCUS_COOLDOWN;
    this.deepFocusUses += 1;
    this.contextSwitchTimer = Math.max(0, this.contextSwitchTimer - 0.8);

    this.pulseRings.push({
      x: this.player.x,
      y: this.player.y,
      radius: 16,
      maxRadius: DEEP_FOCUS_RADIUS,
      life: 0.38,
      maxLife: 0.38,
    });

    let clearedCount = 0;
    this.pings = this.pings.filter((ping) => {
      const dx = ping.x - this.player.x;
      const dy = ping.y - this.player.y;
      if (Math.hypot(dx, dy) <= DEEP_FOCUS_RADIUS) {
        clearedCount += 1;
        this.spawnBurst(ping.x, ping.y, '#84A98C', 10);
        return false;
      }
      return true;
    });

    // Push nearby regression bugs back slightly
    for (const bug of this.bugs) {
      const dx = bug.x - this.player.x;
      const dy = bug.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist <= DEEP_FOCUS_RADIUS) {
        const push = (DEEP_FOCUS_RADIUS - dist) * 1.1;
        bug.x = Math.max(24, Math.min(ARENA_WIDTH - 24, bug.x + (dx / dist) * push));
        bug.y = Math.max(24, Math.min(ARENA_HEIGHT - 24, bug.y + (dy / dist) * push));
      }
    }

    const label = clearedCount > 0 ? `DEEP FOCUS (${clearedCount} CLEARED)` : 'DEEP FOCUS';
    this.addFloatingText(this.player.x, this.player.y - 26, label, '#84A98C');
    this.emitHud();
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    this.update(dt);
    this.render();

    if (this.running) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    this.elapsedSprintTime += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.deepFocusCooldown = Math.max(0, this.deepFocusCooldown - dt);
    this.contextSwitchTimer = Math.max(0, this.contextSwitchTimer - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 28);

    // Passive focus regeneration when not context-switched
    if (this.contextSwitchTimer <= 0) {
      this.focus = Math.min(100, this.focus + 3.8 * dt);
    }

    this.updatePlayer(dt);
    this.updateTasks(dt);
    this.updateSpawners(dt);
    this.updatePings(dt);
    this.updateBugs(dt);
    this.updateEffects(dt);

    // Check sprint end conditions
    if (this.shipProgress >= 100) {
      this.shipProgress = 100;
      this.finishSprint(true);
      return;
    }

    if (this.timeRemaining <= 0) {
      this.finishSprint(false);
      return;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number): void {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const penaltyFactor = this.contextSwitchTimer > 0 ? 0.52 : 1.0;
    const speed = BASE_PLAYER_SPEED * penaltyFactor;

    this.player.vx = moveX * speed;
    this.player.vy = moveY * speed;

    this.player.x = Math.max(
      this.player.radius + 10,
      Math.min(ARENA_WIDTH - this.player.radius - 10, this.player.x + this.player.vx * dt)
    );
    this.player.y = Math.max(
      this.player.radius + 10,
      Math.min(ARENA_HEIGHT - this.player.radius - 10, this.player.y + this.player.vy * dt)
    );

    const actualSpeed = Math.hypot(this.player.vx, this.player.vy);
    this.speedAccum += actualSpeed * dt;

    this.player.trail.push({ x: this.player.x, y: this.player.y });
    if (this.player.trail.length > 10) {
      this.player.trail.shift();
    }
  }

  private updateTasks(dt: number): void {
    const completedIds = new Set<number>();

    for (const task of this.tasks) {
      task.pulsePhase += dt * 3.2;
      const dist = Math.hypot(this.player.x - task.x, this.player.y - task.y);
      if (dist <= task.captureRadius + this.player.radius * 0.5) {
        const focusBonus = this.focus >= 65 ? 1.2 : this.focus < 30 ? 0.85 : 1.0;
        task.progress += (dt / 1.05) * focusBonus;
        this.shipProgress = Math.min(100, this.shipProgress + 2.0 * dt);

        if (task.progress >= 1) {
          completedIds.add(task.id);
          this.shipProgress = Math.min(100, this.shipProgress + 15);
          this.focus = Math.min(100, this.focus + 5);
          this.spawnBurst(task.x, task.y, '#F59E0B', 16);
          this.addFloatingText(task.x, task.y - 18, '+15% SHIP', '#F59E0B');
        }
      } else {
        task.progress = Math.max(0, task.progress - dt * 0.18);
      }
    }

    if (completedIds.size > 0) {
      this.tasks = this.tasks.filter((t) => !completedIds.has(t.id));
      while (this.tasks.length < 4) {
        this.spawnCodeTask();
      }
    }
  }

  private updateSpawners(dt: number): void {
    // Notification Pings
    const pingInterval = Math.max(0.55, 1.85 / Math.max(0.4, this.mutator.ping_spawn_multiplier));
    this.pingSpawnTimer -= dt;
    if (this.pingSpawnTimer <= 0 && this.pings.length < 12) {
      this.pingSpawnTimer = pingInterval * (0.8 + Math.random() * 0.4);
      this.spawnPing();
    }

    // Regression Bugs spawn faster under low focus + mutator
    const lowFocusFactor = this.focus < 45 ? 1.55 : this.focus < 70 ? 1.15 : 0.85;
    const bugInterval = Math.max(
      1.0,
      4.2 / (Math.max(0.4, this.mutator.bug_spawn_multiplier) * lowFocusFactor)
    );
    this.bugSpawnTimer -= dt;
    if (this.bugSpawnTimer <= 0 && this.bugs.length < 8) {
      this.bugSpawnTimer = bugInterval * (0.8 + Math.random() * 0.4);
      this.spawnBug();
    }
  }

  private updatePings(dt: number): void {
    const surviving: NotificationPing[] = [];

    for (const ping of this.pings) {
      ping.ttl -= dt;
      if (ping.ttl <= 0) continue;

      if (ping.warmup > 0) {
        ping.warmup = Math.max(0, ping.warmup - dt);
        surviving.push(ping);
        continue;
      }

      if (ping.chasing) {
        const dx = this.player.x - ping.x;
        const dy = this.player.y - ping.y;
        const dist = Math.hypot(dx, dy) || 1;
        const chaseSpeed = 105 + this.sprint * 8;
        ping.vx += ((dx / dist) * chaseSpeed - ping.vx) * Math.min(1, dt * 2.5);
        ping.vy += ((dy / dist) * chaseSpeed - ping.vy) * Math.min(1, dt * 2.5);
      }

      ping.x += ping.vx * dt;
      ping.y += ping.vy * dt;

      if (ping.x < 20 || ping.x > ARENA_WIDTH - 20) ping.vx *= -1;
      if (ping.y < 20 || ping.y > ARENA_HEIGHT - 20) ping.vy *= -1;

      const distToPlayer = Math.hypot(this.player.x - ping.x, this.player.y - ping.y);
      if (distToPlayer <= this.player.radius + ping.radius) {
        const drain = 13 * this.mutator.focus_drain_multiplier;
        this.focus = Math.max(0, this.focus - drain);
        this.contextSwitchTimer = Math.max(
          this.contextSwitchTimer,
          this.mutator.context_switch_penalty_sec
        );
        this.pingsHit += 1;
        this.screenShake = 6;
        this.spawnBurst(ping.x, ping.y, '#E09F3E', 12);
        this.addFloatingText(
          ping.x,
          ping.y - 16,
          `-${Math.round(drain)} FOCUS // CONTEXT SWITCH`,
          '#E09F3E'
        );
        continue;
      }

      surviving.push(ping);
    }

    this.pings = surviving;
  }

  private updateBugs(dt: number): void {
    const surviving: RegressionBug[] = [];

    for (const bug of this.bugs) {
      bug.ttl -= dt;
      bug.wobblePhase += dt * 7;
      if (bug.ttl <= 0) continue;

      if (bug.warmup > 0) {
        bug.warmup = Math.max(0, bug.warmup - dt);
        surviving.push(bug);
        continue;
      }

      const dx = this.player.x - bug.x;
      const dy = this.player.y - bug.y;
      const dist = Math.hypot(dx, dy) || 1;
      const aggroSpeed = (this.focus < 45 ? 148 : 112) + this.sprint * 7;
      bug.vx = (dx / dist) * aggroSpeed;
      bug.vy = (dy / dist) * aggroSpeed;

      bug.x += bug.vx * dt;
      bug.y += bug.vy * dt;

      const distToPlayer = Math.hypot(this.player.x - bug.x, this.player.y - bug.y);
      if (distToPlayer <= this.player.radius + bug.radius) {
        this.shipProgress = Math.max(0, this.shipProgress - 5);
        this.focus = Math.max(0, this.focus - 6 * this.mutator.focus_drain_multiplier);
        this.bugsHit += 1;
        this.screenShake = 9;
        this.spawnBurst(bug.x, bug.y, '#D95D39', 16);
        this.addFloatingText(bug.x, bug.y - 18, '-5% REGRESSION!', '#D95D39');
        continue;
      }

      surviving.push(bug);
    }

    this.bugs = surviving;
  }

  private updateEffects(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      return p.life > 0;
    });

    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life -= dt;
      ft.y -= 28 * dt;
      return ft.life > 0;
    });

    this.pulseRings = this.pulseRings.filter((ring) => {
      ring.life -= dt;
      const t = 1 - ring.life / ring.maxLife;
      ring.radius = 16 + (ring.maxRadius - 16) * t;
      return ring.life > 0;
    });
  }

  private spawnCodeTask(): void {
    const margin = 72;
    let bestX = ARENA_WIDTH / 2;
    let bestY = ARENA_HEIGHT / 2;

    for (let attempt = 0; attempt < 15; attempt++) {
      const cx = margin + Math.random() * (ARENA_WIDTH - margin * 2);
      const cy = margin + Math.random() * (ARENA_HEIGHT - margin * 2);
      const tooCloseToPlayer = Math.hypot(cx - this.player.x, cy - this.player.y) < 110;
      const tooCloseToTask = this.tasks.some((t) => Math.hypot(cx - t.x, cy - t.y) < 130);
      if (!tooCloseToPlayer && !tooCloseToTask) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }

    const label = TASK_LABELS[Math.floor(Math.random() * TASK_LABELS.length)];
    this.tasks.push({
      id: this.nextEntityId++,
      x: bestX,
      y: bestY,
      radius: 17,
      captureRadius: 46,
      progress: 0,
      label,
      pulsePhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnPing(): void {
    const flavorInfo = PING_FLAVORS[Math.floor(Math.random() * PING_FLAVORS.length)];
    const chasing = Math.random() < 0.58;
    const pos = this.randomArenaPositionAwayFromPlayer(140);
    const angle = Math.random() * Math.PI * 2;
    const speed = chasing ? 60 : 95 + Math.random() * 55;

    this.pings.push({
      id: this.nextEntityId++,
      x: pos.x,
      y: pos.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 14,
      flavor: flavorInfo.flavor,
      warmup: 0.55,
      ttl: 11,
      chasing,
    });
  }

  private spawnBug(): void {
    const pos = this.randomEdgePosition();
    this.bugs.push({
      id: this.nextEntityId++,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: 15,
      warmup: 0.65,
      ttl: 14,
      wobblePhase: Math.random() * Math.PI * 2,
    });
  }

  private randomArenaPositionAwayFromPlayer(minDist: number): { x: number; y: number } {
    for (let i = 0; i < 12; i++) {
      const x = 40 + Math.random() * (ARENA_WIDTH - 80);
      const y = 40 + Math.random() * (ARENA_HEIGHT - 80);
      if (Math.hypot(x - this.player.x, y - this.player.y) >= minDist) {
        return { x, y };
      }
    }
    return { x: 60, y: 60 };
  }

  private randomEdgePosition(): { x: number; y: number } {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: Math.random() * ARENA_WIDTH, y: 26 };
    if (side === 1) return { x: ARENA_WIDTH - 26, y: Math.random() * ARENA_HEIGHT };
    if (side === 2) return { x: Math.random() * ARENA_WIDTH, y: ARENA_HEIGHT - 26 };
    return { x: 26, y: Math.random() * ARENA_HEIGHT };
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color,
        size: 2 + Math.random() * 2.5,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private finishSprint(cleared: boolean): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitHud();

    const avgMoveSpeed =
      this.elapsedSprintTime > 0 ? Math.round(this.speedAccum / this.elapsedSprintTime) : 0;

    this.callbacks.onSprintEnd({
      sprint: this.sprint,
      cleared,
      ship_progress: Math.round(this.shipProgress),
      focus_remaining: Math.round(this.focus),
      pings_hit: this.pingsHit,
      bugs_hit: this.bugsHit,
      deep_focus_uses: this.deepFocusUses,
      avg_move_speed: avgMoveSpeed,
    });
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      sprint: this.sprint,
      timeRemaining: this.timeRemaining,
      shipProgress: this.shipProgress,
      focus: this.focus,
      pingsHit: this.pingsHit,
      bugsHit: this.bugsHit,
      deepFocusUses: this.deepFocusUses,
      deepFocusCooldown: this.deepFocusCooldown,
      contextSwitchRemaining: this.contextSwitchTimer,
      activeMutator: this.mutator,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.screenShake > 0) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(sx, sy);
    }

    // Background
    ctx.fillStyle = '#1B1410';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Warm Blueprint Grid
    ctx.strokeStyle = 'rgba(245, 237, 226, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let x = 0; x <= ARENA_WIDTH; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_HEIGHT);
    }
    for (let y = 0; y <= ARENA_HEIGHT; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
    }
    ctx.stroke();

    // Context-switch / low-focus border vignette
    if (this.contextSwitchTimer > 0) {
      ctx.strokeStyle = 'rgba(224, 159, 62, 0.6)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, ARENA_WIDTH - 6, ARENA_HEIGHT - 6);
    } else if (this.focus < 35) {
      ctx.strokeStyle = 'rgba(217, 93, 57, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, ARENA_WIDTH - 4, ARENA_HEIGHT - 4);
    }

    // Pulse Rings
    for (const ring of this.pulseRings) {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(132, 169, 140, ${alpha * 0.9})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Code Task Nodes
    for (const task of this.tasks) {
      const pulse = Math.sin(task.pulsePhase) * 3;
      // Capture zone
      ctx.beginPath();
      ctx.arc(task.x, task.y, task.captureRadius + pulse, 0, Math.PI * 2);
      ctx.fillStyle = task.progress > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.07)';
      ctx.fill();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Progress arc
      if (task.progress > 0) {
        ctx.beginPath();
        ctx.arc(
          task.x,
          task.y,
          task.captureRadius + 4,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * task.progress
        );
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }

      // Core node
      ctx.beginPath();
      ctx.arc(task.x, task.y, task.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#2B2018';
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#F5EDE2';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('</>', task.x, task.y);

      ctx.fillStyle = 'rgba(245, 237, 226, 0.85)';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText(task.label, task.x, task.y + task.radius + 13);
    }

    // Notification Pings
    for (const ping of this.pings) {
      const style = PING_FLAVORS.find((f) => f.flavor === ping.flavor) ?? PING_FLAVORS[0];
      ctx.save();
      if (ping.warmup > 0) {
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(ping.x, ping.y, ping.radius + ping.warmup * 18, 0, Math.PI * 2);
        ctx.strokeStyle = style.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.roundRect(
        ping.x - ping.radius,
        ping.y - ping.radius,
        ping.radius * 2,
        ping.radius * 2,
        7
      );
      ctx.fillStyle = style.color;
      ctx.fill();
      ctx.strokeStyle = '#F5EDE2';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#17120E';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.badge, ping.x, ping.y + 0.5);
      ctx.restore();
    }

    // Regression Bugs
    for (const bug of this.bugs) {
      ctx.save();
      if (bug.warmup > 0) {
        ctx.globalAlpha = 0.45;
      }
      ctx.translate(bug.x, bug.y);
      ctx.rotate(Math.sin(bug.wobblePhase) * 0.16);

      ctx.beginPath();
      const spikes = 6;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? bug.radius + 3 : bug.radius - 4;
        const a = (Math.PI * i) / spikes;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#D95D39';
      ctx.fill();
      ctx.strokeStyle = '#F5EDE2';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#F5EDE2';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BUG', 0, 0.5);
      ctx.restore();
    }

    // Player Trail
    for (let i = 0; i < this.player.trail.length; i++) {
      const pt = this.player.trail[i];
      const alpha = ((i + 1) / this.player.trail.length) * 0.28;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.player.radius * 0.65, 0, Math.PI * 2);
      ctx.fillStyle =
        this.contextSwitchTimer > 0
          ? `rgba(224, 159, 62, ${alpha})`
          : `rgba(233, 196, 106, ${alpha})`;
      ctx.fill();
    }

    // Player
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius + 5, 0, Math.PI * 2);
    ctx.fillStyle =
      this.contextSwitchTimer > 0 ? 'rgba(224, 159, 62, 0.22)' : 'rgba(233, 196, 106, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.contextSwitchTimer > 0 ? '#E09F3E' : '#E9C46A';
    ctx.fill();
    ctx.strokeStyle = '#F5EDE2';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#17120E';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('>_', this.player.x, this.player.y + 0.5);
    ctx.restore();

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Texts
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
