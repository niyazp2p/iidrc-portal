"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  FileText,
  ListChecks,
  Lock,
  Minus,
  Play,
  ShieldAlert,
  SkipForward,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { ReasonModal } from "@/components/cases/ReasonModal";
import { useInvalidateWorkflow, useWorkflow } from "@/hooks/useWorkflow";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { workflowApi } from "@/lib/api/workflow";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatIST, formatISTDate } from "@/lib/utils";
import {
  getSlaBadgeInfo,
  getStageMeta,
  STAGE_CATALOG_META,
} from "@/lib/workflow";
import { useAuthStore } from "@/stores/authStore";
import type { CaseStatus } from "@/types/cases";
import type { WorkflowOverviewResponse } from "@/types/workflow";
import {
  RollupBadge,
  StageActionBadge,
  StageStatusBadge,
} from "./StageStatusBadge";
import { WorkflowOverrideModal } from "./WorkflowOverrideModal";

type BoardView = "stages" | "log";

export interface WorkflowBoardProps {
  /** Optional case status from parent (omitted inside arbitrator portal). */
  caseStatus?: CaseStatus;
  caseId: string;
  isCasePaused?: boolean;
  isCaseArchived?: boolean;
  /** Optional callback to switch staff straight to the Arbitrator & neutrality tab. */
  onNeedsDeclaration?: () => void;
  /** Optional callback to open Vault upload pre-filled for a gatekeeper doc. */
  onUploadDoc?: (stageNo: number, docType: string) => void;
}

export function WorkflowBoard({
  caseId,
  caseStatus,
  isCasePaused = false,
  isCaseArchived = false,
  onNeedsDeclaration,
  onUploadDoc,
}: WorkflowBoardProps) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasRole = useAuthStore((s) => s.hasRole);
  const invalidateWorkflow = useInvalidateWorkflow();

  const canProgress = hasPermission("workflow:stage:progress");
  const canSkip08 = hasPermission("workflow:stage08:skip");
  const canUpload = hasPermission("vault:docs:upload");
  const isSuperAdmin = hasRole("SUPER_ADMIN");

  const [view, setView] = useState<BoardView>("stages");
  const [initStatus, setInitStatus] = useState<ButtonStatus>("idle");
  const [busyStageKey, setBusyStageKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [skipOpen, setSkipOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const { data: workflow, isLoading, error, refetch } = useWorkflow(caseId);

  const canInitialize =
    canProgress &&
    !isCaseArchived &&
    (!caseStatus || caseStatus === "REGISTERED" || caseStatus === "PAUSED");

  function jumpToStage(stageNo: number) {
    setView("stages");
    setTimeout(() => {
      const el = document.getElementById(`workflow-stage-${stageNo}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  async function handleInitialize() {
    setActionError(null);
    setInitStatus("loading");
    try {
      await workflowApi.initialize(caseId);
      invalidateWorkflow(caseId);
      setInitStatus("success");
      toast.success("11-stage workflow initialized at Stage 01.");
    } catch (err) {
      setInitStatus("idle");
      setActionError(parseApiError(err));
    }
  }

  async function handleStageAction(
    stageNo: number,
    action: "start" | "complete"
  ) {
    const key = `${stageNo}:${action}`;
    setActionError(null);
    setBusyStageKey(key);

    try {
      const updated =
        action === "start"
          ? await workflowApi.startStage(caseId, stageNo)
          : await workflowApi.completeStage(caseId, stageNo);
      invalidateWorkflow(caseId);
      toast.success(
        action === "start"
          ? `Stage ${String(stageNo).padStart(2, "0")} started.`
          : stageNo === 11
            ? "Final Award stage completed. Case Vault sealed."
            : `Stage ${String(stageNo).padStart(2, "0")} completed.`
      );
      void updated;
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setBusyStageKey(null);
    }
  }

  async function handleSkip08(reason: string) {
    setActionError(null);
    await workflowApi.skipStage08(caseId, { reason });
    invalidateWorkflow(caseId);
    toast.success("Stage 08 skipped. Stage 09 is now open.");
  }

  function handleOverridden(next: WorkflowOverviewResponse) {
    invalidateWorkflow(caseId);
    toast.success(
      `Workflow updated to Stage ${String(next.current_stage).padStart(2, "0")}.`
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    const apiErr = parseApiError(error);
    return (
      <AlertBanner
        variant="error"
        title="Could not load workflow"
        message={apiErr.message}
        requestId={apiErr.status >= 500 ? apiErr.requestId : null}
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
          >
            Retry
          </button>
        }
      />
    );
  }

  // Uninitialized state (404 from GET /workflow)
  if (!workflow) {
    return (
      <div className="space-y-5">
        {actionError && (
          <AlertBanner
            variant={actionError.status === 409 ? "warning" : "error"}
            title="Could not initialize workflow"
            message={actionError.message}
            requestId={actionError.status >= 500 ? actionError.requestId : null}
          />
        )}

        <div className="rounded-2xl border border-dashed border-border bg-canvas/60 px-5 py-10 text-center sm:px-8">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-gold-hover">
            <ListChecks strokeWidth={1.6} className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            Workflow not started yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-muted">
            {caseStatus &&
            [
              "DRAFT",
              "SUBMITTED",
              "UNDER_REVIEW",
              "RETURNED",
              "REJECTED",
            ].includes(caseStatus)
              ? "Initialize the 11-stage arbitration schedule once this case is approved and registered."
              : "Start the 11-stage workflow to track SLA deadlines, required documents, and formal transitions from intake to Final Award."}
          </p>

          {canInitialize && (
            <div className="mt-5">
              <Button
                size="md"
                status={initStatus}
                loadingText="Initializing…"
                successText="Initialized"
                onClick={() => void handleInitialize()}
              >
                <Play strokeWidth={1.65} className="h-3.5 w-3.5" />
                <span>Initialize 11-stage workflow</span>
              </Button>
            </div>
          )}
        </div>

        {/* Compact stage preview grid */}
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(STAGE_CATALOG_META).map((meta) => (
            <div key={meta.stageNo} className="bg-surface px-4 py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-semibold text-ink-muted">
                  {String(meta.stageNo).padStart(2, "0")}
                </span>
                <span className="text-[10.5px] tabular-nums text-ink-muted">
                  {meta.slaDays}d SLA
                </span>
              </div>
              <p className="mt-1 font-semibold text-ink">{meta.title}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const stage11 = workflow.stages.find((s) => s.stage_no === 11);
  const isVaultSealed = stage11?.status === "COMPLETED";
  const completedCount = workflow.stages.filter(
    (s) => s.status === "COMPLETED" || s.status === "SKIPPED"
  ).length;
  const pctComplete = Math.round((completedCount / 11) * 100);
  const actionsLocked = isVaultSealed || isCaseArchived || isCasePaused;

  return (
    <div className="space-y-5">
      {/* Summary Header & Interactive 11-Segment Status Rail */}
      <div className="rounded-2xl border border-border bg-canvas/65 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <RollupBadge label={workflow.rollup_badge} />
              <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink">
                Stage {String(workflow.current_stage).padStart(2, "0")} / 11
              </span>
              <span className="text-xs font-medium tabular-nums text-ink-muted">
                {completedCount} of 11 finished ({pctComplete}%)
              </span>
              {isVaultSealed && (
                <Badge variant="dark" size="sm">
                  <Lock strokeWidth={1.6} className="h-3 w-3" />
                  <span>Vault sealed</span>
                </Badge>
              )}
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">
                {getStageMeta(workflow.current_stage).title}
              </span>{" "}
              — {getStageMeta(workflow.current_stage).description}
            </p>
          </div>

          {isSuperAdmin && (
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0 self-start sm:self-auto"
              onClick={() => setOverrideOpen(true)}
            >
              <ShieldAlert strokeWidth={1.6} className="h-3.5 w-3.5 text-ink" />
              <span>Override stage</span>
            </Button>
          )}
        </div>

        {/* Interactive 11-segment visual bar */}
        <div
          className="mt-4 grid grid-cols-11 gap-1.5"
          aria-label="Workflow progress — click a stage to jump"
        >
          {workflow.stages.map((s) => (
            <button
              key={s.stage_no}
              type="button"
              onClick={() => jumpToStage(s.stage_no)}
              title={`Jump to Stage ${String(s.stage_no).padStart(2, "0")}: ${getStageMeta(s.stage_no).title} (${s.status})`}
              aria-label={`Jump to Stage ${s.stage_no}: ${getStageMeta(s.stage_no).title}`}
              className={cn(
                "h-2 rounded-full transition-all duration-150 hover:opacity-85 cursor-pointer",
                s.status === "COMPLETED"
                  ? "bg-emerald-600"
                  : s.status === "IN_PROGRESS"
                    ? isCasePaused
                      ? "bg-amber-500 ring-2 ring-amber-500/25"
                      : "bg-gold ring-2 ring-gold/25"
                    : s.status === "SKIPPED"
                      ? "bg-amber-400"
                      : s.status === "OVERRIDDEN"
                        ? "bg-ink"
                        : "bg-border/90"
              )}
            />
          ))}
        </div>
      </div>

      {/* Vault Sealed / Case Paused Context Banners */}
      {isVaultSealed && (
        <AlertBanner
          variant="locked"
          title="Case closed & Vault permanently sealed"
          message="Stage 11 (Final Award) is complete. Standard workflow edits are disabled; only a Super Admin override can modify stage records."
        />
      )}

      {!isVaultSealed && isCasePaused && (
        <AlertBanner
          variant="warning"
          title="Case is on hold"
          message="Resume the case before starting, completing, or skipping workflow stages."
        />
      )}

      {/* Action Error Feedback */}
      {actionError && (
        <AlertBanner
          variant={
            actionError.isVaultLocked
              ? "locked"
              : actionError.isGatekeeperDocMissing ||
                  actionError.isNeutralityGate
                ? "warning"
                : "error"
          }
          title={
            actionError.isGatekeeperDocMissing
              ? "Required document missing"
              : actionError.isNeutralityGate
                ? "Section 12(1) declaration required"
                : actionError.isVaultLocked
                  ? "Vault is locked"
                  : "Action could not be completed"
          }
          message={
            actionError.isGatekeeperDocMissing
              ? `${actionError.message} Upload it in the Case Vault tab, or ask a Super Admin if an override is warranted.`
              : actionError.message
          }
          requestId={actionError.status >= 500 ? actionError.requestId : null}
          onDismiss={() => setActionError(null)}
          action={
            actionError.isNeutralityGate && onNeedsDeclaration ? (
              <button
                type="button"
                onClick={onNeedsDeclaration}
                className="font-semibold text-ink underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Open Arbitrator &amp; neutrality tab
              </button>
            ) : actionError.isGatekeeperDocMissing &&
              onUploadDoc &&
              canUpload &&
              !actionsLocked ? (
              <button
                type="button"
                onClick={() =>
                  onUploadDoc(
                    workflow.current_stage,
                    STAGE_CATALOG_META[workflow.current_stage]
                      ?.requiredDocType ?? "EVIDENCE"
                  )
                }
                className="font-semibold text-ink underline decoration-gold underline-offset-4 cursor-pointer"
              >
                Upload required document
              </button>
            ) : undefined
          }
        />
      )}

      {/* Sub-view Switcher: Stages vs Transition Log */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
        <div
          role="tablist"
          aria-label="Workflow view"
          className="inline-flex rounded-full border border-border bg-canvas p-0.5 text-xs font-semibold"
        >
          {(
            [
              { id: "stages", label: "Stages (11)" },
              {
                id: "log",
                label: `Transition log (${workflow.transitions.length})`,
              },
            ] as const
          ).map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(item.id)}
                className={cn(
                  "relative rounded-full px-3.5 py-1.5 transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="workflow-subtab-pill"
                    transition={{ duration: 0.2, ease: EASE_SLEEK }}
                    className="absolute inset-0 rounded-full border border-gold/35 bg-surface shadow-xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-ink-muted">
          IST timestamps · All deadlines advisory
        </span>
      </div>

      {/* Main Content */}
      <AnimatePresence mode="wait" initial={false}>
        {view === "stages" ? (
          <motion.ol
            key="wf-stages"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
            className="divide-y divide-border/80 overflow-hidden rounded-2xl border border-border bg-surface shadow-soft"
          >
            {workflow.stages.map((stage) => {
              const meta = getStageMeta(stage.stage_no);
              const slaBadge = getSlaBadgeInfo(stage, nowMs, {
                isPaused: isCasePaused,
                isArchived: isCaseArchived,
              });

              const isPending = stage.status === "PENDING";
              const isInProgress = stage.status === "IN_PROGRESS";
              const isCompleted = stage.status === "COMPLETED";
              const isSkipped = stage.status === "SKIPPED";
              const isOverridden = stage.status === "OVERRIDDEN";

              const showStart = canProgress && !actionsLocked && isPending;
              const showComplete =
                canProgress && !actionsLocked && (isInProgress || isOverridden);
              const showSkip08 =
                stage.stage_no === 8 &&
                canSkip08 &&
                !actionsLocked &&
                (isPending || isInProgress);

              const startingThis = busyStageKey === `${stage.stage_no}:start`;
              const completingThis =
                busyStageKey === `${stage.stage_no}:complete`;

              return (
                <li
                  key={stage.stage_no}
                  id={`workflow-stage-${stage.stage_no}`}
                  className={cn(
                    "px-4 py-4 transition-colors sm:px-5",
                    isInProgress && !isCasePaused
                      ? "border-l-[3px] border-l-gold bg-gold-soft/30"
                      : isInProgress && isCasePaused
                        ? "border-l-[3px] border-l-amber-500 bg-amber-50/40"
                        : "hover:bg-canvas/50"
                  )}
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    {/* Left: Marker + Details */}
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold tabular-nums",
                          isCompleted
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : isInProgress
                              ? "border-gold bg-gold-soft text-gold-hover"
                              : isSkipped
                                ? "border-amber-300 bg-amber-50 text-amber-800"
                                : isOverridden
                                  ? "border-ink bg-ink text-white"
                                  : "border-border bg-canvas text-ink-muted"
                        )}
                      >
                        {isCompleted ? (
                          <Check strokeWidth={2.3} className="h-3.5 w-3.5" />
                        ) : isSkipped ? (
                          <Minus strokeWidth={2} className="h-3.5 w-3.5" />
                        ) : (
                          String(stage.stage_no).padStart(2, "0")
                        )}
                      </span>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {meta.title}
                          </span>
                          <StageStatusBadge status={stage.status} />
                          {slaBadge && (
                            <Badge variant={slaBadge.variant} size="sm">
                              {slaBadge.label}
                            </Badge>
                          )}
                          {meta.optional && (
                            <span className="rounded-md border border-border bg-canvas px-1.5 py-[1px] text-[10px] font-medium text-ink-muted">
                              Optional
                            </span>
                          )}
                        </div>

                        <p className="text-xs leading-relaxed text-ink-muted">
                          {meta.description}
                        </p>

                        {/* Meta row: Required doc + Upload shortcut + Dates */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-[11px] text-ink-muted">
                          {meta.requiredDocLabel && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-canvas px-2 py-0.5 text-[10.5px] font-medium text-ink">
                              <FileText
                                strokeWidth={1.6}
                                className="h-3 w-3 text-gold-hover"
                              />
                              <span>Requires: {meta.requiredDocLabel}</span>
                            </span>
                          )}

                          {meta.requiredDocType &&
                            meta.requiredDocLabel &&
                            onUploadDoc &&
                            canUpload &&
                            !actionsLocked && (
                              <button
                                type="button"
                                disabled={Boolean(busyStageKey)}
                                onClick={() =>
                                  onUploadDoc(
                                    stage.stage_no,
                                    meta.requiredDocType!
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-gold/40 bg-gold-soft/80 px-2 py-0.5 text-[10.5px] font-semibold text-gold-hover transition-colors hover:bg-gold hover:text-white cursor-pointer"
                              >
                                <Upload strokeWidth={1.75} className="h-2.5 w-2.5" />
                                <span>Upload {meta.requiredDocLabel}</span>
                              </button>
                            )}

                          {stage.sla_due_at && (
                            <span className="tabular-nums">
                              Target: {formatISTDate(stage.sla_due_at)}
                            </span>
                          )}

                          {stage.started_at && (
                            <span className="tabular-nums">
                              Started: {formatISTDate(stage.started_at)}
                            </span>
                          )}

                          {stage.completed_at && (
                            <span className="tabular-nums">
                              {isSkipped ? "Skipped" : "Done"}:{" "}
                              {formatISTDate(stage.completed_at)}
                            </span>
                          )}
                        </div>

                        {stage.skipped_reason && (
                          <p className="mt-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-950">
                            Skip reason: {stage.skipped_reason}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Context-Aware Action Buttons */}
                    {(showStart || showComplete || showSkip08) && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-11 lg:pl-0">
                        {showStart && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={startingThis}
                            loadingText="Starting…"
                            disabled={Boolean(busyStageKey) && !startingThis}
                            onClick={() =>
                              void handleStageAction(stage.stage_no, "start")
                            }
                          >
                            <Play strokeWidth={1.6} className="h-3 w-3" />
                            <span>Start</span>
                          </Button>
                        )}

                        {showComplete && (
                          <Button
                            size="sm"
                            loading={completingThis}
                            loadingText="Completing…"
                            disabled={Boolean(busyStageKey) && !completingThis}
                            onClick={() =>
                              void handleStageAction(stage.stage_no, "complete")
                            }
                          >
                            {stage.stage_no === 11 ? (
                              <Lock strokeWidth={1.75} className="h-3.5 w-3.5" />
                            ) : (
                              <Check strokeWidth={1.9} className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {stage.stage_no === 11
                                ? "Complete & seal Vault"
                                : "Mark complete"}
                            </span>
                          </Button>
                        )}

                        {showSkip08 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={Boolean(busyStageKey)}
                            onClick={() => setSkipOpen(true)}
                          >
                            <SkipForward
                              strokeWidth={1.6}
                              className="h-3.5 w-3.5"
                            />
                            <span>Skip stage</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </motion.ol>
        ) : (
          <motion.div
            key="wf-log"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_SLEEK }}
          >
            {workflow.transitions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-canvas/50 px-5 py-10 text-center text-xs text-ink-muted">
                No transitions recorded yet.
              </div>
            ) : (
              <ol className="divide-y divide-border/80 overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
                {workflow.transitions.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-col gap-2 px-4 py-3.5 text-xs transition-colors hover:bg-canvas/45 sm:flex-row sm:items-start sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StageActionBadge action={t.action} />
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-ink">
                          {t.from_stage !== null
                            ? `S${String(t.from_stage).padStart(2, "0")}`
                            : "Init"}
                          <ArrowRight
                            strokeWidth={1.6}
                            className="h-3 w-3 text-ink-muted"
                          />
                          <span>S{String(t.to_stage).padStart(2, "0")}</span>
                        </span>
                        <span className="font-medium text-ink">
                          {getStageMeta(t.to_stage).title}
                        </span>
                      </div>
                      <p className="leading-relaxed text-ink-muted">
                        {t.reason}
                      </p>
                    </div>

                    <div className="shrink-0 text-left sm:text-right">
                      {t.actor_staff_code_snapshot && (
                        <p className="font-mono text-[10.5px] font-semibold text-ink">
                          {t.actor_staff_code_snapshot}
                        </p>
                      )}
                      <p className="mt-0.5 text-[10.5px] tabular-nums text-ink-muted">
                        {formatIST(t.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Skip Stage 08 Modal (strict minLength=5) */}
      <ReasonModal
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        title="Skip Stage 08 — Interim Relief"
        subtitle="Mark interim relief as not applicable and automatically advance to Stage 09 (Hearing Coordination)."
        fieldLabel="Reason for skipping"
        placeholder="e.g., Neither party requested interim relief under Section 17"
        confirmLabel="Skip Stage 08"
        confirmVariant="secondary"
        required
        minLength={5}
        maxLength={1000}
        onConfirm={handleSkip08}
      />

      {/* Super Admin Override Modal (strict minLength=10) */}
      <WorkflowOverrideModal
        open={overrideOpen}
        caseId={caseId}
        currentStage={workflow.current_stage}
        onClose={() => setOverrideOpen(false)}
        onOverridden={handleOverridden}
      />
    </div>
  );
}