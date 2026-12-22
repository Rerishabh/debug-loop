import type { HudSnapshot } from '../types/game';

interface HudBarProps {
  hud: HudSnapshot;
}

export function HudBar({ hud }: HudBarProps) {
  const isLowTime = hud.timeRemaining <= 12;
  const isLowFocus = hud.focus < 35;
  const isContextSwitched = hud.contextSwitchRemaining > 0;
  const pulseReady = hud.deepFocusCooldown <= 0 && hud.focus >= 18;

  return (
    <div className="w-full max-w-[960px] rounded-xl border border-slate-800/90 bg-slate-950/90 px-4 py-3 shadow-lg backdrop-blur">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-center">
        {/* Sprint + Clock */}
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-center">
            <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80">
              Sprint
            </div>
            <div className="font-mono text-lg font-bold leading-tight text-cyan-200">
              #{hud.sprint}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Ship Clock
            </div>
            <div
              className={`font-mono text-xl font-bold tabular-nums ${
                isLowTime ? 'animate-pulse text-rose-400' : 'text-slate-100'
              }`}
            >
              {hud.timeRemaining.toFixed(1)}s
            </div>
          </div>
        </div>

        {/* Ship Progress */}
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-xs">
            <span className="text-emerald-300">SHIP PROGRESS</span>
            <span className="font-bold tabular-nums text-emerald-200">
              {Math.round(hud.shipProgress)}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-100"
              style={{ width: `${Math.min(100, Math.max(0, hud.shipProgress))}%` }}
            />
          </div>
        </div>

        {/* Focus Bar */}
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-xs">
            <span className={isContextSwitched ? 'text-amber-300' : 'text-cyan-300'}>
              {isContextSwitched ? 'CONTEXT SWITCHED' : 'FOCUS'}
            </span>
            <span
              className={`font-bold tabular-nums ${
                isLowFocus ? 'text-rose-400' : 'text-cyan-200'
              }`}
            >
              {Math.round(hud.focus)}/100
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                isContextSwitched
                  ? 'bg-amber-400'
                  : isLowFocus
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-cyan-500 to-sky-300'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, hud.focus))}%` }}
            />
          </div>
        </div>

        {/* Deep Focus + Active Mutator */}
        <div className="flex flex-col items-end justify-center gap-1 text-right">
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                pulseReady
                  ? 'border border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border border-slate-700 bg-slate-800/80 text-slate-400'
              }`}
            >
              [SPACE] {pulseReady ? 'DEEP FOCUS READY' : `${hud.deepFocusCooldown.toFixed(1)}s`}
            </span>
          </div>
          <div className="truncate font-mono text-[11px] text-slate-400">
            MUTATOR: <span className="text-violet-300">{hud.activeMutator.mutator_name}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
