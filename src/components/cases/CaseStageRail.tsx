import { CASE_STAGE_LABELS } from "@/lib/cases";
import { cn } from "@/lib/utils";

export function CaseStageRail({
  currentStage,
  isPaused = false,
  isArchived = false,
}: {
  currentStage: number;
  isPaused?: boolean;
  isArchived?: boolean;
}) {
  const clamped = Math.max(0, Math.min(11, currentStage));
  const stageLabel = CASE_STAGE_LABELS[clamped] ?? `Stage ${clamped}`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
            Stage {String(clamped).padStart(2, "0")} / 11
          </span>
          <span className="text-border">·</span>
          <span className="font-medium text-ink">{stageLabel}</span>
        </div>
        <span className="text-[11px] text-ink-muted">
          {isArchived
            ? "Archived record"
            : isPaused
              ? "Timeline paused"
              : clamped === 0
                ? "Pre-registration"
                : `${Math.round((clamped / 11) * 100)}% complete`}
        </span>
      </div>

      <div
        className="grid grid-cols-11 gap-1"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={11}
        aria-label={`Case progress: ${stageLabel}`}
      >
        {Array.from({ length: 11 }, (_, idx) => {
          const step = idx + 1;
          const completed = step < clamped || (clamped === 11 && step === 11);
          const current = step === clamped && clamped > 0 && clamped < 11;
          return (
            <div
              key={step}
              title={`Stage ${String(step).padStart(2, "0")}: ${CASE_STAGE_LABELS[step]}`}
              className={cn(
                "h-1.5 rounded-full transition-colors duration-200",
                completed
                  ? isArchived
                    ? "bg-ink"
                    : "bg-emerald-600"
                  : current
                    ? isPaused
                      ? "bg-amber-500"
                      : "bg-gold"
                    : "bg-border"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}