import type { MutatorConfig, TelemetryPayload } from '../types/game';

interface TransitionCardProps {
  telemetry: TelemetryPayload;
  previousMutator: MutatorConfig;
  nextMutator: MutatorConfig | null;
  loading: boolean;
  onStartNextSprint: () => void;
}

interface DiffBadgeProps {
  label: string;
  before: number;
  after: number;
  unit: string;
  decimals: number;
}

function DiffBadge({ label, before, after, unit, decimals }: DiffBadgeProps) {
  const delta = after - before;
  const increased = delta > 0.001;
  const decreased = delta < -0.001;
  const badgeStyle = increased
    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
    : decreased
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
      : 'border-slate-700 bg-slate-900 text-slate-300';

  return (
    <span className={`rounded-md border px-2.5 py-1 font-mono text-xs ${badgeStyle}`}>
      <span className="text-slate-400">{label} </span>
      <span className="text-slate-400">
        {before.toFixed(decimals)}
        {unit}
      </span>
      <span className="mx-1 text-slate-500">&rarr;</span>
      <span className="font-bold">
        {after.toFixed(decimals)}
        {unit}
      </span>
    </span>
  );
}

export function TransitionCard({
  telemetry,
  previousMutator,
  nextMutator,
  loading,
  onStartNextSprint,
}: TransitionCardProps) {
  return (
    <div className="w-full max-w-2xl rounded-2xl border border-slate-700/80 bg-slate-950/95 p-6 shadow-2xl backdrop-blur">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-slate-400">
            Sprint #{telemetry.sprint} Telemetry Report
          </div>
          <h2
            className={`mt-1 text-2xl font-bold tracking-tight ${
              telemetry.cleared ? 'text-emerald-300' : 'text-rose-400'
            }`}
          >
            {telemetry.cleared ? 'SPRINT SHIPPED // 100% DEPLOYED' : 'DEADLINE MISSED // SPRINT FAILED'}
          </h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
            telemetry.cleared
              ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {telemetry.ship_progress}% SHIPPED
        </span>
      </div>

      {/* Compact Telemetry Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="font-mono text-[10px] text-slate-400">FOCUS LEFT</div>
          <div className="font-mono text-base font-bold text-cyan-300">
            {telemetry.focus_remaining}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="font-mono text-[10px] text-slate-400">PINGS HIT</div>
          <div className="font-mono text-base font-bold text-amber-300">
            {telemetry.pings_hit}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="font-mono text-[10px] text-slate-400">BUGS HIT</div>
          <div className="font-mono text-base font-bold text-rose-400">
            {telemetry.bugs_hit}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="font-mono text-[10px] text-slate-400">DEEP FOCUS</div>
          <div className="font-mono text-base font-bold text-sky-300">
            {telemetry.deep_focus_uses}x
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="font-mono text-[10px] text-slate-400">AVG SPEED</div>
          <div className="font-mono text-base font-bold text-slate-200">
            {telemetry.avg_move_speed} px/s
          </div>
        </div>
      </div>

      {/* AI Game Master Callout */}
      <div className="mt-5 rounded-xl border border-violet-500/30 bg-violet-950/20 p-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-violet-300">
            AI Game Master // Sprint #{telemetry.sprint + 1} Adaptation
          </span>
          {nextMutator && (
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              via {nextMutator.provider}
            </span>
          )}
        </div>

        {loading || !nextMutator ? (
          <div className="mt-3 flex items-center gap-2 font-mono text-sm text-slate-300">
            <span className="inline-block h-2 w-2 animate-ping rounded-full bg-violet-400" />
            Analyzing sprint telemetry &amp; calibrating next mutator...
          </div>
        ) : (
          <>
            <p className="mt-2.5 text-base font-medium leading-relaxed text-slate-100">
              &ldquo;{nextMutator.callout}&rdquo;
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-violet-400/40 bg-violet-500/15 px-2.5 py-1 font-mono text-xs font-bold text-violet-200">
                {nextMutator.mutator_name}
              </span>
              <DiffBadge
                label="Pings"
                before={previousMutator.ping_spawn_multiplier}
                after={nextMutator.ping_spawn_multiplier}
                unit="x"
                decimals={2}
              />
              <DiffBadge
                label="Bugs"
                before={previousMutator.bug_spawn_multiplier}
                after={nextMutator.bug_spawn_multiplier}
                unit="x"
                decimals={2}
              />
              <DiffBadge
                label="Drain"
                before={previousMutator.focus_drain_multiplier}
                after={nextMutator.focus_drain_multiplier}
                unit="x"
                decimals={2}
              />
              <DiffBadge
                label="Penalty"
                before={previousMutator.context_switch_penalty_sec}
                after={nextMutator.context_switch_penalty_sec}
                unit="s"
                decimals={1}
              />
            </div>
          </>
        )}
      </div>

      {/* Action */}
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          disabled={loading || !nextMutator}
          onClick={onStartNextSprint}
          className="cursor-pointer rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 font-mono text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          START SPRINT #{telemetry.sprint + 1} [ENTER]
        </button>
      </div>
    </div>
  );
}
