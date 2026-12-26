import { CASE_STAGE_LABELS } from "@/lib/cases";
import { cn } from "@/lib/utils";

export function CaseStageRail({
  currentStage,
  isPaused = false,
  isArchived = false,
  compact = false,
  className,
}: {
  currentStage: number;
  isPaused?: boolean;
  isArchived?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(11, currentStage));
  const stageLabel = CASE_STAGE_LABELS[clamped] ?? `Stage ${clamped}`;
  const pct = Math.round((clamped / 11) * 100);

  const statusText = isArchived
    ? "Archived"
    : isPaused
      ? "Paused"
      : clamped === 0
        ? "Pre-registration"
        : `${pct}% complete`;

  const statusTone = isArchived
    ? "border-border bg-canvas text-ink-muted"
    : isPaused
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : clamped === 11
        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
        : clamped === 0
          ? "border-border bg-canvas text-ink-muted"
          : "border-gold/30 bg-gold-soft text-gold-hover";

  return (
    <div className={cn(compact ? "space-y-1.5" : "space-y-2.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-ink">
            {String(clamped).padStart(2, "0")} / 11
          </span>
          <span className="truncate font-semibold text-ink">{stageLabel}</span>
        </div>

        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums",
            statusTone
          )}
        >
          {statusText}
        </span>
      </div>

      <div
        className="grid grid-cols-11 gap-1"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={11}
        aria-label={`Case progress: Stage ${clamped} of 11, ${stageLabel} (${statusText})`}
      >
        {Array.from({ length: 11 }, (_, idx) => {
          const step = idx + 1;
          const completed = step < clamped || (clamped === 11 && step === 11);
          const current = step === clamped && clamped > 0 && clamped < 11;
          return (
            <div
              key={step}
              data-stage={step}
              title={`Stage ${String(step).padStart(2, "0")}: ${CASE_STAGE_LABELS[step]}`}
              className={cn(
                "rounded-full transition-colors duration-200",
                compact ? "h-1.5" : "h-2",
                completed
                  ? isArchived
                    ? "bg-ink/80"
                    : "bg-emerald-600"
                  : current
                    ? isPaused
                      ? "bg-amber-500 ring-2 ring-amber-500/25"
                      : "bg-gold ring-2 ring-gold/25"
                    : "bg-border/90"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}