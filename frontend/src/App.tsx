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
    <div className="flex h-screen w-full flex-col items-center overflow-hidden bg-[#17120E] px-4 py-3 text-[#F5EDE2]">
      {/* Header */}
      <header className="mb-2 flex w-full max-w-[960px] shrink-0 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-[#3D3127] bg-[#231C16] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F59E0B]">
            DEBUG LOOP
          </span>
          <span className="hidden font-mono text-xs text-[#B8A99A] sm:inline">
            WASD / Arrows &bull; SPACE Pulse
          </span>
        </div>
      </header>

      {/* HUD */}
      <div className="w-full max-w-[960px] shrink-0">
        <HudBar hud={hud} />
      </div>

      {/* Arena Container */}
      <div className="relative mt-2.5 flex w-full max-w-[960px] flex-1 min-h-0 items-center justify-center overflow-hidden rounded-2xl border border-[#3D3127] bg-[#1B1410] shadow-2xl">
        <canvas
          ref={canvasRef}
          style={{ aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}` }}
          className="block max-h-full max-w-full"
        />

        {/* Title Overlay */}
        {phase === 'title' && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#17120E]/85 p-4 backdrop-blur-sm">
            <div className="max-w-lg rounded-2xl border border-[#3D3127] bg-[#231C16] p-6 text-center shadow-2xl">
              <h1 className="text-4xl font-bold tracking-tight text-[#F5EDE2]">DEBUG LOOP</h1>
              <p className="mt-3 text-sm leading-relaxed text-[#B8A99A]">
                Hit 100% Ship Progress before time runs out. Dodge pings and bugs — then face the
                AI Game Master.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2 text-left font-mono text-xs">
                <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/80 p-2.5">
                  <div className="font-bold text-[#F59E0B]">&lt;/&gt; TASKS</div>
                  <div className="mt-1 text-[#B8A99A]">Stand in ring to ship</div>
                </div>
                <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/80 p-2.5">
                  <div className="font-bold text-[#E09F3E]">@ # ! PINGS</div>
                  <div className="mt-1 text-[#B8A99A]">Drains Focus &amp; slows</div>
                </div>
                <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/80 p-2.5">
                  <div className="font-bold text-[#84A98C]">[SPACE] PULSE</div>
                  <div className="mt-1 text-[#B8A99A]">Clears pings (-18 Focus)</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startSprint(sprint, activeMutator)}
                className="mt-6 cursor-pointer rounded-xl bg-[#F59E0B] px-7 py-3 font-mono text-sm font-bold text-[#17120E] shadow-lg transition hover:bg-[#D97706]"
              >
                LAUNCH SPRINT #1
              </button>
            </div>
          </div>
        )}

        {/* Transition Overlay */}
        {phase === 'transition' && lastTelemetry && (
          <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#17120E]/85 p-4 backdrop-blur-sm">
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
