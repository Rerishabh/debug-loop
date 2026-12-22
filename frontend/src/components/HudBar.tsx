import type { HudSnapshot } from '../types/game';

interface HudBarProps {
  hud: HudSnapshot;
}

function formatMutatorName(name: string): string {
  return name
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function HudBar({ hud }: HudBarProps) {
  const isLowTime = hud.timeRemaining <= 12;
  const isLowFocus = hud.focus < 35;
  const isContextSwitched = hud.contextSwitchRemaining > 0;
  const pulseReady = hud.deepFocusCooldown <= 0 && hud.focus >= 18;

  return (
    <div className="w-full max-w-[960px] rounded-xl border border-[#3D3127] bg-[#231C16]/95 px-4 py-3 shadow-lg backdrop-blur">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-center">
        {/* Sprint + Clock */}
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-[#C97A40]/50 bg-[#2B2018] px-2.5 py-1 text-center">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#B8A99A]">
              Sprint
            </div>
            <div className="font-mono text-lg font-bold leading-tight text-[#F59E0B]">
              #{hud.sprint}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#B8A99A]">
              Time
            </div>
            <div
              className={`font-mono text-xl font-bold tabular-nums ${
                isLowTime ? 'animate-pulse text-[#D95D39]' : 'text-[#F5EDE2]'
              }`}
            >
              {hud.timeRemaining.toFixed(1)}s
            </div>
          </div>
        </div>

        {/* Ship Progress */}
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-xs">
            <span className="text-[#F59E0B]">SHIP</span>
            <span className="font-bold tabular-nums text-[#F5EDE2]">
              {Math.round(hud.shipProgress)}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#17120E]">
            <div
              className="h-full rounded-full bg-[#F59E0B] transition-all duration-100"
              style={{ width: `${Math.min(100, Math.max(0, hud.shipProgress))}%` }}
            />
          </div>
        </div>

        {/* Focus Bar */}
        <div>
          <div className="mb-1 flex items-center justify-between font-mono text-xs">
            <span className={isContextSwitched ? 'text-[#E09F3E]' : 'text-[#84A98C]'}>
              {isContextSwitched ? 'CONTEXT SWITCHED' : 'FOCUS'}
            </span>
            <span
              className={`font-bold tabular-nums ${
                isLowFocus ? 'text-[#D95D39]' : 'text-[#F5EDE2]'
              }`}
            >
              {Math.round(hud.focus)}/100
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#17120E]">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                isContextSwitched
                  ? 'bg-[#E09F3E]'
                  : isLowFocus
                    ? 'bg-[#D95D39]'
                    : 'bg-[#84A98C]'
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
                  ? 'border border-[#84A98C]/60 bg-[#84A98C]/15 text-[#F5EDE2]'
                  : 'border border-[#3D3127] bg-[#17120E]/80 text-[#B8A99A]'
              }`}
            >
              [SPACE] {pulseReady ? 'READY' : `${hud.deepFocusCooldown.toFixed(1)}s`}
            </span>
          </div>
          {hud.activeMutator.mutator_name !== 'BASELINE_SPRINT' && (
            <div className="truncate font-mono text-[11px] text-[#E9C46A]">
              {formatMutatorName(hud.activeMutator.mutator_name)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
