import { useCallback, useEffect, useRef, useState } from 'react';
import { requestSprintAdaptation } from './api/adapt';
import { HudBar } from './components/HudBar';
import { TransitionCard } from './components/TransitionCard';
import { ARENA_HEIGHT, ARENA_WIDTH, DebugLoopEngine } from './game/engine';
import {
  DEFAULT_MUTATOR,
  type GamePhase,
  type HudSnapshot,
  type MutatorConfig,
  type TelemetryPayload,
} from './types/game';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DebugLoopEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [sprint, setSprint] = useState(1);
  const [activeMutator, setActiveMutator] = useState<MutatorConfig>(DEFAULT_MUTATOR);
  const [hud, setHud] = useState<HudSnapshot>({
    sprint: 1,
    timeRemaining: 60,
    shipProgress: 0,
    focus: 100,
    pingsHit: 0,
    bugsHit: 0,
    deepFocusUses: 0,
    deepFocusCooldown: 0,
    contextSwitchRemaining: 0,
    activeMutator: DEFAULT_MUTATOR,
  });

  const [lastTelemetry, setLastTelemetry] = useState<TelemetryPayload | null>(null);
  const [nextMutator, setNextMutator] = useState<MutatorConfig | null>(null);
  const [adapting, setAdapting] = useState(false);

  const handleSprintEnd = useCallback(async (telemetry: TelemetryPayload) => {
    setLastTelemetry(telemetry);
    setNextMutator(null);
    setAdapting(true);
    setPhase('transition');

    const adapted = await requestSprintAdaptation(telemetry);
    setNextMutator(adapted);
    setAdapting(false);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new DebugLoopEngine(canvas, DEFAULT_MUTATOR, {
      onHudUpdate: setHud,
      onSprintEnd: handleSprintEnd,
    });
    engineRef.current = engine;

    window.addEventListener('keydown', engine.handleKeyDown);
    window.addEventListener('keyup', engine.handleKeyUp);

    return () => {
      window.removeEventListener('keydown', engine.handleKeyDown);
      window.removeEventListener('keyup', engine.handleKeyUp);
      engine.stop();
    };
  }, [handleSprintEnd]);

  const startSprint = useCallback((targetSprint: number, mutator: MutatorConfig) => {
    setSprint(targetSprint);
    setActiveMutator(mutator);
    setPhase('playing');
    engineRef.current?.startSprint(targetSprint, mutator);
  }, []);

  const handleStartNextSprint = useCallback(() => {
    if (!nextMutator || !lastTelemetry) return;
    startSprint(lastTelemetry.sprint + 1, nextMutator);
  }, [lastTelemetry, nextMutator, startSprint]);

  useEffect(() => {
    if (phase !== 'transition' || adapting || !nextMutator) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleStartNextSprint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, adapting, nextMutator, handleStartNextSprint]);

  return (
    <div className="flex h-screen w-full flex-col items-center overflow-hidden bg-[#07090f] px-4 py-3 text-slate-100">
      {/* Header */}
      <header className="mb-2 flex w-full max-w-[960px] shrink-0 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
            DEBUG LOOP
          </span>
          <span className="hidden font-mono text-xs text-slate-400 sm:inline">
            WASD / Arrows to move &bull; SPACE for Deep Focus Pulse
          </span>
        </div>
        <div className="font-mono text-xs text-slate-500">
          60fps Deterministic Arena + AI Mutator
        </div>
      </header>

      {/* HUD */}
      <div className="w-full max-w-[960px] shrink-0">
        <HudBar hud={hud} />
      </div>

      {/* Arena Container */}
      <div className="relative mt-2.5 flex w-full max-w-[960px] flex-1 min-h-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-[#080c14] shadow-2xl">
        <canvas
          ref={canvasRef}
          style={{ aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}` }}
          className="block max-h-full max-w-full"
        />

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-sm">
            <div className="max-w-lg rounded-2xl border border-slate-700/80 bg-slate-900/95 p-6 text-center shadow-2xl">
              <div className="font-mono text-xs uppercase tracking-widest text-cyan-400">
                Arcade-Strategy // 60s Sprints
              </div>
              <h1 className="mt-2 text-4xl font-bold tracking-tight text-white">DEBUG LOOP</h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Stand on <span className="font-semibold text-emerald-300">Code Tasks</span> to hit{' '}
                <span className="font-mono text-emerald-200">100% Ship Progress</span> before the
                60s clock runs out. Dodge{' '}
                <span className="font-semibold text-amber-300">Notification Pings</span> and{' '}
                <span className="font-semibold text-rose-400">Regression Bugs</span> — then face
                the AI Game Master between sprints.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2 text-left font-mono text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
                  <div className="font-bold text-emerald-300">&lt;/&gt; TASKS</div>
                  <div className="mt-1 text-slate-400">Stand inside ring to ship code</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
                  <div className="font-bold text-amber-300">@ # ! PINGS</div>
                  <div className="mt-1 text-slate-400">Drain Focus &amp; slow movement</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
                  <div className="font-bold text-cyan-300">[SPACE] PULSE</div>
                  <div className="mt-1 text-slate-400">Clears nearby pings (-18 Focus)</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startSprint(sprint, activeMutator)}
                className="mt-6 cursor-pointer rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-7 py-3 font-mono text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
              >
                LAUNCH SPRINT #1
              </button>
            </div>
          </div>
        )}

        {/* Transition Overlay */}
        {phase === 'transition' && lastTelemetry && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-sm">
            <TransitionCard
              telemetry={lastTelemetry}
              previousMutator={activeMutator}
              nextMutator={nextMutator}
              loading={adapting}
              onStartNextSprint={handleStartNextSprint}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
