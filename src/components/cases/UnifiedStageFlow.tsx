"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  ListChecks,
  Lock,
  Minus,
  Play,
  Plus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Upload,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { ArbitratorAssignmentBadge } from "@/components/arbitrators/ArbitratorAssignmentBadge";
import { ReasonModal } from "@/components/cases/ReasonModal";
import {
  RollupBadge,
  StageStatusBadge,
} from "@/components/workflow/StageStatusBadge";
import { WorkflowOverrideModal } from "@/components/workflow/WorkflowOverrideModal";
import { CourierDeliveryLedger } from "@/components/notices/CourierDeliveryLedger";
import { useInvalidateWorkflow } from "@/hooks/useWorkflow";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vaultApi } from "@/lib/api/vault";
import { workflowApi } from "@/lib/api/workflow";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatFileSize, formatISTDate } from "@/lib/utils";
import { formatDocType } from "@/lib/vault";
import {
  getSlaBadgeInfo,
  getStageMeta,
  STAGE_CATALOG_META,
} from "@/lib/workflow";
import { useAuthStore } from "@/stores/authStore";
import type {
  ArbitratorAssignmentResponse,
  NeutralityDeclarationResponse,
} from "@/types/arbitrators";
import type { CaseStatus } from "@/types/cases";
import type { VaultDocumentResponse } from "@/types/vault";
import type { WorkflowOverviewResponse } from "@/types/workflow";

export interface VaultStageGroup {
  stage_no: number;
  documents: VaultDocumentResponse[];
}

export interface UnifiedStageFlowProps {
  caseId: string;
  caseStatus: CaseStatus;
  isCasePaused: boolean;
  isCaseArchived: boolean;
  workflow: WorkflowOverviewResponse | null | undefined;
  workflowLoading: boolean;
  workflowError: unknown;
  onRetryWorkflow: () => void;
  vaultStages: VaultStageGroup[];
  isVaultLocked: boolean;
  declaration: NeutralityDeclarationResponse | null | undefined;
  sessionArbAssignment: ArbitratorAssignmentResponse | null;
  canInviteArbitrator: boolean;
  onInviteArbitrator: () => void;
  onViewDeclaration: () => void;
  onOpenUpload: (stageNo: number, docType: string) => void;
  onOpenNoticeDispatch?: (stageNo: number) => void;
}

export function UnifiedStageFlow({
  caseId,
  caseStatus,
  isCasePaused,
  isCaseArchived,
  workflow,
  workflowLoading,
  workflowError,
  onRetryWorkflow,
  vaultStages,
  isVaultLocked,
  declaration,
  sessionArbAssignment,
  canInviteArbitrator,
  onInviteArbitrator,
  onViewDeclaration,
  onOpenUpload,
  onOpenNoticeDispatch,
}: UnifiedStageFlowProps) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasRole = useAuthStore((s) => s.hasRole);
  const invalidateWorkflow = useInvalidateWorkflow();

  const canProgress = hasPermission("workflow:stage:progress");
  const canSkip08 = hasPermission("workflow:stage08:skip");
  const canUpload = hasPermission("vault:docs:upload");
  const canSendNotice = hasPermission("notices:send");
  const isSuperAdmin = hasRole("SUPER_ADMIN");

  const [expandedStage, setExpandedStage] = useState<number | null>(
    workflow?.current_stage ?? 1
  );
  const [initStatus, setInitStatus] = useState<ButtonStatus>("idle");
  const [busyStageKey, setBusyStageKey] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [skipOpen, setSkipOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Automatically expand the newly active stage when progression occurs
  useEffect(() => {
    if (workflow?.current_stage) {
      setExpandedStage(workflow.current_stage);
    }
  }, [workflow?.current_stage]);

  const docsByStage = new Map<number, VaultDocumentResponse[]>();
  for (const g of vaultStages) {
    docsByStage.set(g.stage_no, g.documents);
  }

  function jumpToStage(stageNo: number) {
    setExpandedStage(stageNo);
    setTimeout(() => {
      const el = document.getElementById(`unified-stage-${stageNo}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  async function handleInitialize() {
    setActionError(null);
    setInitStatus("loading");
    try {
      await workflowApi.initialize(caseId);
      invalidateWorkflow(caseId);
      setInitStatus("success");
      toast.success("11-stage workflow started at Stage 01.");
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
      if (action === "start") {
        await workflowApi.startStage(caseId, stageNo);
        toast.success(`Stage ${String(stageNo).padStart(2, "0")} started.`);
      } else {
        await workflowApi.completeStage(caseId, stageNo);
        toast.success(
          stageNo === 11
            ? "Final Award completed. Case Vault sealed."
            : `Stage ${String(stageNo).padStart(2, "0")} completed.`
        );
      }
      invalidateWorkflow(caseId);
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
    toast.success("Stage 08 skipped. Moving to Stage 09.");
  }

  async function handlePreview(doc: VaultDocumentResponse) {
    setPreviewingId(doc.id);
    try {
      const res = await vaultApi.previewDocument(doc.id);
      if (typeof window !== "undefined") {
        window.open(res.signed_url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setPreviewingId(null);
    }
  }
  async function handlePreviewById(docId: string) {
  setPreviewingId(docId);
  try {
    const res = await vaultApi.previewDocument(docId);
    if (typeof window !== "undefined") {
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    }
  } catch (err) {
    toast.error(parseApiError(err).message);
  } finally {
    setPreviewingId(null);
  }
}
  
  

  if (workflowLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    );
  }

  if (workflowError) {
    const apiErr = parseApiError(workflowError);
    return (
      <AlertBanner
        variant="error"
        title="Could not load case workflow"
        message={apiErr.message}
        requestId={apiErr.status >= 500 ? apiErr.requestId : null}
        action={
          <button
            type="button"
            onClick={onRetryWorkflow}
            className="font-semibold underline decoration-gold underline-offset-4 cursor-pointer"
          >
            Retry
          </button>
        }
      />
    );
  }

  if (!workflow) {
    const canInit =
      canProgress &&
      !isCaseArchived &&
      (caseStatus === "REGISTERED" || caseStatus === "PAUSED");

    return (
      <div className="space-y-4">
        {actionError && (
          <AlertBanner
            variant="error"
            title="Could not initialize workflow"
            message={actionError.message}
          />
        )}
        <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center shadow-soft">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/30 bg-gold-soft text-gold-hover">
            <ListChecks strokeWidth={1.6} className="h-5.5 w-5.5" />
          </div>
          <h2 className="mt-3.5 text-base font-semibold text-ink">
            Start the 11-stage case journey
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-muted">
            Once started, you can upload required documents, track deadlines,
            and complete every milestone sequentially from this single screen.
          </p>
          {canInit && (
            <div className="mt-5">
              <Button
                size="md"
                status={initStatus}
                loadingText="Starting…"
                successText="Started"
                onClick={() => void handleInitialize()}
              >
                <Play strokeWidth={1.7} className="h-4 w-4" />
                <span>Start 11-stage workflow</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const stage11 = workflow.stages.find((s) => s.stage_no === 11);
  const isVaultSealed = stage11?.status === "COMPLETED" || isVaultLocked;
  const completedCount = workflow.stages.filter(
    (s) => s.status === "COMPLETED" || s.status === "SKIPPED"
  ).length;
  const pctComplete = Math.round((completedCount / 11) * 100);
  const actionsLocked = isVaultSealed || isCaseArchived || isCasePaused;

  return (
    <div className="min-w-0 space-y-4">
      {/* Progress Overview Card */}
      <div className="relative rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="shrink-0">
              <RollupBadge label={workflow.rollup_badge} />
            </span>
            <span className="shrink-0 rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink">
              Stage {String(workflow.current_stage).padStart(2, "0")} / 11
            </span>
            <span className="whitespace-nowrap text-xs font-medium tabular-nums text-ink-muted">
              {completedCount} of 11 done ({pctComplete}%)
            </span>
            {isVaultSealed && (
              <span className="shrink-0">
                <Badge variant="dark" size="sm">
                  <Lock className="h-3 w-3" />
                  <span>Vault sealed</span>
                </Badge>
              </span>
            )}
          </div>

          {isSuperAdmin && (
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={() => setOverrideOpen(true)}
            >
              <ShieldAlert strokeWidth={1.6} className="h-3.5 w-3.5" />
              <span>Override</span>
            </Button>
          )}
        </div>

        {/* Clickable 11-Segment Bar (padded so active ring never clips) */}
        <div
          className="mt-3 grid grid-cols-11 gap-1.5 px-0.5 py-1"
          aria-label="Workflow progress — click any stage to expand"
        >
          {workflow.stages.map((s) => {
            const meta = getStageMeta(s.stage_no);
            const isSelected = expandedStage === s.stage_no;
            return (
              <button
                key={s.stage_no}
                type="button"
                onClick={() => jumpToStage(s.stage_no)}
                title={`Stage ${String(s.stage_no).padStart(2, "0")}: ${meta.title}`}
                aria-label={`Jump to Stage ${s.stage_no}: ${meta.title}`}
                className={cn(
                  "h-2 min-w-0 rounded-full transition-all duration-150 cursor-pointer",
                  s.status === "COMPLETED"
                    ? "bg-emerald-600"
                    : s.status === "IN_PROGRESS"
                      ? isCasePaused
                        ? "bg-amber-500"
                        : "bg-gold"
                      : s.status === "SKIPPED"
                        ? "bg-amber-400"
                        : s.status === "OVERRIDDEN"
                          ? "bg-ink"
                          : "bg-border",
                  isSelected &&
                    "relative z-10 ring-2 ring-gold/50 ring-offset-1 ring-offset-surface"
                )}
              />
            );
          })}
        </div>
      </div>

      {/* Action Error Banner */}
      {actionError && (
        <AlertBanner
          variant={
            actionError.isGatekeeperDocMissing || actionError.isNeutralityGate
              ? "warning"
              : actionError.isVaultLocked
                ? "locked"
                : "error"
          }
          title={
            actionError.isGatekeeperDocMissing
              ? "Required document missing"
              : actionError.isNeutralityGate
                ? "Section 12(1) declaration required"
                : "Action could not be completed"
          }
          message={actionError.message}
          onDismiss={() => setActionError(null)}
          action={
            actionError.isGatekeeperDocMissing &&
            canUpload &&
            !actionsLocked ? (
              <button
                type="button"
                onClick={() =>
                  onOpenUpload(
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

      {/* Sequential 11-Stage Accordion */}
      <ol className="relative space-y-2.5">
        {workflow.stages.map((stage) => {
          const meta = getStageMeta(stage.stage_no);
          const stageDocs = docsByStage.get(stage.stage_no) ?? [];
          const isExpanded = expandedStage === stage.stage_no;
          const isPending = stage.status === "PENDING";
          const isInProgress = stage.status === "IN_PROGRESS";
          const isCompleted = stage.status === "COMPLETED";
          const isSkipped = stage.status === "SKIPPED";
          const isOverridden = stage.status === "OVERRIDDEN";

          const slaBadge = getSlaBadgeInfo(stage, nowMs, {
            isPaused: isCasePaused,
            isArchived: isCaseArchived,
          });

          const reqDocType = meta.requiredDocType;
          const matchedReqDoc = reqDocType
            ? stageDocs.find(
                (d) => d.doc_type.toUpperCase() === reqDocType.toUpperCase()
              )
            : undefined;

          const showStart = canProgress && !actionsLocked && isPending;
          const showComplete =
            canProgress && !actionsLocked && (isInProgress || isOverridden);
          const showSkip08 =
            stage.stage_no === 8 &&
            canSkip08 &&
            !actionsLocked &&
            (isPending || isInProgress);

          const startingThis = busyStageKey === `${stage.stage_no}:start`;
          const completingThis = busyStageKey === `${stage.stage_no}:complete`;

          return (
            <li
              key={stage.stage_no}
              id={`unified-stage-${stage.stage_no}`}
              className={cn(
                "relative scroll-mt-24 overflow-hidden rounded-2xl border bg-surface transition-all duration-150",
                isInProgress && !isCasePaused
                  ? "z-10 border-gold/55 shadow-soft ring-1 ring-gold/15"
                  : isInProgress && isCasePaused
                    ? "z-10 border-amber-300 shadow-soft"
                    : isExpanded
                      ? "z-[5] border-ink/20 shadow-soft"
                      : "z-0 border-border"
              )}
            >
              {/* Stage Header Row */}
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() =>
                  setExpandedStage(isExpanded ? null : stage.stage_no)
                }
                className={cn(
                  "flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors sm:items-center sm:px-5 cursor-pointer",
                  isInProgress && !isCasePaused
                    ? "bg-gold-soft/25 hover:bg-gold-soft/40"
                    : "hover:bg-canvas/60"
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                  <span
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold tabular-nums sm:mt-0",
                      isCompleted
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : isInProgress
                          ? "border-gold bg-gold text-white"
                          : isSkipped
                            ? "border-amber-300 bg-amber-50 text-amber-800"
                            : isOverridden
                              ? "border-ink bg-ink text-white"
                              : "border-border bg-canvas text-ink-muted"
                    )}
                  >
                    {isCompleted ? (
                      <Check strokeWidth={2.4} className="h-3.5 w-3.5" />
                    ) : isSkipped ? (
                      <Minus strokeWidth={2.2} className="h-3.5 w-3.5" />
                    ) : (
                      String(stage.stage_no).padStart(2, "0")
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={cn(
                          "break-words text-sm font-semibold leading-snug",
                          isPending ? "text-ink-muted" : "text-ink"
                        )}
                      >
                        {meta.title}
                      </span>
                      <span className="shrink-0">
                        <StageStatusBadge status={stage.status} />
                      </span>
                      {slaBadge && !isCompleted && !isSkipped && (
                        <span className="shrink-0">
                          <Badge variant={slaBadge.variant} size="sm">
                            {slaBadge.label}
                          </Badge>
                        </span>
                      )}
                      {meta.optional && (
                        <span className="shrink-0 rounded border border-border bg-canvas px-1.5 py-[1px] text-[10px] font-medium text-ink-muted">
                          Optional
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-1 flex shrink-0 items-center gap-2 text-xs text-ink-muted sm:mt-0 sm:gap-2.5">
                  {stageDocs.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-ink">
                      <FileText className="h-3 w-3 shrink-0 text-gold-hover" />
                      {stageDocs.length}
                    </span>
                  )}
                  {isCompleted && stage.completed_at && (
                    <span className="hidden whitespace-nowrap text-[11px] tabular-nums sm:inline">
                      {formatISTDate(stage.completed_at)}
                    </span>
                  )}
                  <ChevronDown
                    strokeWidth={1.7}
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform duration-200",
                      isExpanded && "rotate-180 text-ink"
                    )}
                  />
                </div>
              </button>

              {/* Expanded Stage Workspace */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_SLEEK }}
                    className="overflow-hidden border-t border-border/80"
                  >
                    <div className="space-y-4 bg-canvas/65 px-4 py-4 shadow-[inset_0_1px_0_rgba(17,24,39,0.03)] sm:px-5 sm:py-5">
                      {/* Description & Dates */}
                      <div className="flex flex-col justify-between gap-2 text-xs sm:flex-row sm:items-start sm:gap-4">
                        <p className="min-w-0 flex-1 leading-relaxed text-ink-muted">
                          {meta.description}
                        </p>
                        {(stage.sla_due_at || stage.started_at) && (
                          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-ink-muted">
                            {stage.sla_due_at && (
                              <span className="whitespace-nowrap">
                                Target: {formatISTDate(stage.sla_due_at)}
                              </span>
                            )}
                            {stage.started_at && (
                              <span className="whitespace-nowrap">
                                Started: {formatISTDate(stage.started_at)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {stage.skipped_reason && (
                        <p className="break-words rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-xs text-amber-950">
                          <span className="font-semibold">Skip reason:</span>{" "}
                          {stage.skipped_reason}
                        </p>
                      )}

                      {/* Stage 04 Special Inline Arbitrator & Sec 12(1) Box */}
                      {stage.stage_no === 4 && (
                        <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 text-xs shadow-[0_1px_2px_rgba(17,24,39,0.02)] sm:flex-row sm:items-center sm:p-4">
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <div
                              className={cn(
                                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                                declaration
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-gold-soft text-gold-hover"
                              )}
                            >
                              {declaration ? (
                                <ShieldCheck className="h-4 w-4" />
                              ) : (
                                <Scale className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-ink">
                                  Arbitrator &amp; Section 12(1)
                                </span>
                                {declaration ? (
                                  <Badge variant="success" size="sm" dot>
                                    Signed &amp; unlocked
                                  </Badge>
                                ) : sessionArbAssignment ? (
                                  <ArbitratorAssignmentBadge
                                    status={sessionArbAssignment.status}
                                  />
                                ) : (
                                  <Badge variant="warning" size="sm">
                                    Pending
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                                {declaration
                                  ? `Signed on ${formatISTDate(declaration.signed_at)}.`
                                  : sessionArbAssignment
                                    ? "Waiting for arbitrator to accept and upload their declaration."
                                    : "Invite an empanelled neutral to unlock Stage 04."}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 self-start sm:self-center">
                            {declaration ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={onViewDeclaration}
                              >
                                View declaration
                              </Button>
                            ) : canInviteArbitrator ? (
                              <Button size="sm" onClick={onInviteArbitrator}>
                                <UserPlus className="h-3.5 w-3.5" />
                                <span>Invite arbitrator</span>
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      )}

                      {/* Required Document Checklist Box */}
                      {meta.requiredDocLabel && meta.requiredDocType && (
                        <div
                          className={cn(
                            "flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-xs sm:flex-row sm:items-center sm:p-4",
                            matchedReqDoc
                              ? "border-emerald-200 bg-emerald-50/55"
                              : "border-dashed border-gold/55 bg-gold-soft/35"
                          )}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
                            {matchedReqDoc ? (
                              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600 sm:mt-0" />
                            ) : (
                              <Upload className="mt-0.5 h-4 w-4 shrink-0 text-gold-hover sm:mt-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-ink">
                                Required: {meta.requiredDocLabel}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {matchedReqDoc
                                  ? `Uploaded: ${matchedReqDoc.original_filename}`
                                  : "Upload directly here to satisfy this stage requirement."}
                              </p>
                            </div>
                          </div>

                          {canUpload && !isVaultSealed && !isCaseArchived && (
                            <Button
                              variant={matchedReqDoc ? "secondary" : "primary"}
                              size="sm"
                              className="shrink-0 self-start sm:self-center"
                              onClick={() =>
                                onOpenUpload(
                                  stage.stage_no,
                                  meta.requiredDocType!
                                )
                              }
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>
                                {matchedReqDoc ? "Upload another" : "Upload now"}
                              </span>
                            </Button>
                          )}
                        </div>
                      )}

                      {/* Inline Documents List for This Stage */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                            Stage documents ({stageDocs.length})
                          </span>
                          {canUpload && !isVaultSealed && !isCaseArchived && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenUpload(
                                  stage.stage_no,
                                  meta.requiredDocType ?? "EVIDENCE"
                                )
                              }
                              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-gold-hover transition-colors hover:text-ink cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add file</span>
                            </button>
                          )}
                        </div>

                        {stageDocs.length === 0 ? (
                          <p className="rounded-xl border border-border/80 bg-surface px-3.5 py-2.5 text-[11px] text-ink-muted">
                            No documents uploaded to Stage{" "}
                            {String(stage.stage_no).padStart(2, "0")} yet.
                          </p>
                        ) : (
                          <div className="divide-y divide-border/80 overflow-hidden rounded-xl border border-border bg-surface">
                            {stageDocs.map((doc) => (
                              <div
                                key={doc.id}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-canvas/45"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <FileText className="h-4 w-4 shrink-0 text-gold-hover" />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-ink">
                                      {doc.original_filename}
                                    </p>
                                    <p className="truncate text-[10.5px] tabular-nums text-ink-muted">
                                      {formatDocType(doc.doc_type)}
                                      {doc.version_no > 1
                                        ? ` · v${doc.version_no}`
                                        : ""}{" "}
                                      · {formatFileSize(doc.file_size_bytes)}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={previewingId === doc.id}
                                  onClick={() => void handlePreview(doc)}
                                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 text-[11px] font-medium text-ink transition-colors hover:border-gold/55 hover:bg-surface disabled:opacity-60 cursor-pointer"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                  <span>
                                    {previewingId === doc.id
                                      ? "Opening…"
                                      : "View"}
                                  </span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                        {/* Stage 02 — 4-Medium Notice & Courier Delivery Ledger */}
{stage.stage_no === 2 && (
  <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
    <CourierDeliveryLedger
      caseId={caseId}
      stageNo={stage.stage_no}
      onViewVaultDoc={(docId) => void handlePreviewById(docId)}
      onOpenDispatch={
        canSendNotice && !actionsLocked && onOpenNoticeDispatch
          ? () => onOpenNoticeDispatch(stage.stage_no)
          : undefined
      }
    />
  </div>
)}
                      {/* Stage Progression Controls */}
                      {(showStart || showComplete || showSkip08) && (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/80 pt-3.5">
                          {showSkip08 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="sm:mr-auto"
                              disabled={Boolean(busyStageKey)}
                              onClick={() => setSkipOpen(true)}
                            >
                              <SkipForward className="h-3.5 w-3.5" />
                              <span>Skip stage</span>
                            </Button>
                          )}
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
                              <Play className="h-3 w-3" />
                              <span>Start stage</span>
                            </Button>
                          )}
                          {showComplete && (
                            <Button
                              size="sm"
                              loading={completingThis}
                              loadingText="Completing…"
                              disabled={
                                Boolean(busyStageKey) && !completingThis
                              }
                              onClick={() =>
                                void handleStageAction(
                                  stage.stage_no,
                                  "complete"
                                )
                              }
                            >
                              {stage.stage_no === 11 ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <Check strokeWidth={2.2} className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {stage.stage_no === 11
                                  ? "Complete & seal Vault"
                                  : `Complete Stage ${String(stage.stage_no).padStart(2, "0")}`}
                              </span>
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      <ReasonModal
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        title="Skip Stage 08 — Interim Relief"
        subtitle="Mark interim relief as not applicable and advance to Stage 09."
        fieldLabel="Reason for skipping"
        placeholder="e.g., Neither party requested interim relief under Section 17"
        confirmLabel="Skip Stage 08"
        confirmVariant="secondary"
        required
        minLength={5}
        maxLength={1000}
        onConfirm={handleSkip08}
      />

      <WorkflowOverrideModal
        open={overrideOpen}
        caseId={caseId}
        currentStage={workflow.current_stage}
        onClose={() => setOverrideOpen(false)}
        onOverridden={(next) => {
          invalidateWorkflow(caseId);
          toast.success(
            `Workflow updated to Stage ${String(next.current_stage).padStart(2, "0")}.`
          );
        }}
      />
    </div>
  );
}