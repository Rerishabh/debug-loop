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

function formatMutatorName(name: string): string {
  return name
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatProviderLabel(provider: string): string {
  const normalized = provider.toLowerCase();
  if (normalized.startsWith('groq')) return 'Groq';
  if (normalized.startsWith('gemini')) return 'Gemini';
  if (normalized === 'client-fallback' || normalized === 'deterministic-fallback') {
    return 'Rule Engine';
  }
  return provider;
}

function DiffBadge({ label, before, after, unit, decimals }: DiffBadgeProps) {
  const delta = after - before;
  const increased = delta > 0.001;
  const decreased = delta < -0.001;
  const badgeStyle = increased
    ? 'border-[#D95D39]/50 bg-[#D95D39]/15 text-[#F5EDE2]'
    : decreased
      ? 'border-[#84A98C]/50 bg-[#84A98C]/15 text-[#F5EDE2]'
      : 'border-[#3D3127] bg-[#17120E] text-[#B8A99A]';

  return (
    <span className={`rounded-md border px-2.5 py-1 font-mono text-xs ${badgeStyle}`}>
      <span className="text-[#B8A99A]">{label} </span>
      <span className="text-[#B8A99A]">
        {before.toFixed(decimals)}
        {unit}
      </span>
      <span className="mx-1 text-[#B8A99A]/60">&rarr;</span>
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
    <div className="w-full max-w-2xl rounded-2xl border border-[#3D3127] bg-[#231C16]/95 p-6 shadow-2xl backdrop-blur">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3D3127] pb-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-[#B8A99A]">
            Sprint #{telemetry.sprint}
          </div>
          <h2
            className={`mt-1 text-2xl font-bold tracking-tight ${
              telemetry.cleared ? 'text-[#F59E0B]' : 'text-[#D95D39]'
            }`}
          >
            {telemetry.cleared ? 'SPRINT SHIPPED' : 'SPRINT FAILED'}
          </h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
            telemetry.cleared
              ? 'border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
              : 'border border-[#D95D39]/50 bg-[#D95D39]/15 text-[#D95D39]'
          }`}
        >
          {telemetry.ship_progress}% SHIPPED
        </span>
      </div>

      {/* Compact Telemetry Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/75 p-2.5">
          <div className="font-mono text-[10px] text-[#B8A99A]">FOCUS LEFT</div>
          <div className="font-mono text-base font-bold text-[#84A98C]">
            {telemetry.focus_remaining}%
          </div>
        </div>
        <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/75 p-2.5">
          <div className="font-mono text-[10px] text-[#B8A99A]">PINGS HIT</div>
          <div className="font-mono text-base font-bold text-[#E09F3E]">
            {telemetry.pings_hit}
          </div>
        </div>
        <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/75 p-2.5">
          <div className="font-mono text-[10px] text-[#B8A99A]">BUGS HIT</div>
          <div className="font-mono text-base font-bold text-[#D95D39]">
            {telemetry.bugs_hit}
          </div>
        </div>
        <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/75 p-2.5">
          <div className="font-mono text-[10px] text-[#B8A99A]">DEEP FOCUS</div>
          <div className="font-mono text-base font-bold text-[#E9C46A]">
            {telemetry.deep_focus_uses}x
          </div>
        </div>
        <div className="rounded-lg border border-[#3D3127] bg-[#17120E]/75 p-2.5">
          <div className="font-mono text-[10px] text-[#B8A99A]">AVG SPEED</div>
          <div className="font-mono text-base font-bold text-[#F5EDE2]">
            {telemetry.avg_move_speed} px/s
          </div>
        </div>
      </div>

      {/* AI Game Master Callout */}
      <div className="mt-5 rounded-xl border border-[#C97A40] bg-[#2B2018] p-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E9C46A]">
            NEXT SPRINT
          </span>
          {nextMutator && (
            <span
              title={nextMutator.provider}
              className="rounded border border-[#3D3127] bg-[#17120E] px-2 py-0.5 font-mono text-[10px] text-[#B8A99A]"
            >
              {formatProviderLabel(nextMutator.provider)}
            </span>
          )}
        </div>

        {loading || !nextMutator ? (
          <div className="mt-3 flex items-center gap-2 font-mono text-sm text-[#F5EDE2]">
            <span className="inline-block h-2 w-2 animate-ping rounded-full bg-[#F59E0B]" />
            Analyzing sprint telemetry &amp; calibrating next mutator...
          </div>
        ) : (
          <>
            <p className="mt-2.5 text-base font-medium leading-relaxed text-[#F5EDE2]">
              &ldquo;{nextMutator.callout}&rdquo;
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[#C97A40] bg-[#17120E]/80 px-2.5 py-1 font-mono text-xs font-bold text-[#F59E0B]">
                {formatMutatorName(nextMutator.mutator_name)}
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
          className="cursor-pointer rounded-xl bg-[#F59E0B] px-5 py-2.5 font-mono text-sm font-bold text-[#17120E] shadow-lg transition hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-50"
        >
          NEXT [ENTER]
        </button>
      </div>
    </div>
  );
}
