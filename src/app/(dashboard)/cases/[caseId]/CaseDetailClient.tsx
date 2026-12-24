"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Pencil,
  Scale,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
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
import { InviteArbitratorModal } from "@/components/arbitrators/InviteArbitratorModal";
import { NeutralityDeclarationCard } from "@/components/arbitrators/NeutralityDeclarationCard";
import {
  CaseCoreFields,
  CasePartiesEditor,
} from "@/components/cases/CaseFormFields";
import { CaseStageRail } from "@/components/cases/CaseStageRail";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { ManagerAssignmentModal } from "@/components/cases/ManagerAssignmentModal";
import { Modal } from "@/components/cases/Modal";
import { ReasonModal } from "@/components/cases/ReasonModal";
import { CaseVaultBoard } from "@/components/vault/CaseVaultBoard";
import { WorkflowBoard } from "@/components/workflow/WorkflowBoard";
import { useDeclaration } from "@/hooks/useArbitrators";
import {
  useAssignmentHistory,
  useCaseDetail,
  useInvalidateCases,
} from "@/hooks/useCases";
import { useWorkflow } from "@/hooks/useWorkflow";
import { casesApi } from "@/lib/api/cases";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  ASSIGNMENT_ROLE_LABELS,
  buildUpdatePayload,
  CASE_STATUS_META,
  formatCurrency,
  PARTY_ROLE_LABELS,
  partyResponseToForm,
  validateCaseForm,
  type CaseFormState,
} from "@/lib/cases";
import { EASE_SLEEK } from "@/lib/motion";
import { cn, formatIST, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { ArbitratorAssignmentResponse } from "@/types/arbitrators";
import type { CaseAssignmentResponse, CaseStatus } from "@/types/cases";

type DetailTab =
  | "overview"
  | "workflow"
  | "vault"
  | "parties"
  | "managers"
  | "arbitrator";

type ActiveReasonAction =
  | null
  | { type: "approve" }
  | { type: "return" }
  | { type: "reject" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "withdraw" }
  | { type: "settle" }
  | { type: "delete" }
  | { type: "unassign"; assignment: CaseAssignmentResponse };

export function CaseDetailClient({ caseId }: { caseId: string }) {
  const router = useRouter();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const invalidateCases = useInvalidateCases();

  const canCreate = hasPermission("cases:create");
  const canReview = hasPermission("cases:review");
  const canAssign = hasPermission("cases:assign:manager");
  const canAssignArbitrator = hasPermission("cases:assign:arbitrator");
  const canPause = hasPermission("cases:pause");
  const canWithdraw = hasPermission("cases:withdraw");
  const canSettle = hasPermission("cases:settle");
  const canSoftDelete = hasPermission("cases:soft_delete:error_only");
  const canReadHistory = hasAnyPermission(
    "cases:assign:manager",
    "cases:read:all"
  );

  const [tab, setTab] = useState<DetailTab>("overview");
  const [vaultUploadIntent, setVaultUploadIntent] = useState<{
    stageNo: number;
    docType: string;
    nonce: number;
  } | null>(null);
  const [reasonModal, setReasonModal] = useState<ActiveReasonAction>(null);
  const [assignModal, setAssignModal] = useState<null | "assign" | "reassign">(
    null
  );
  const [inviteArbOpen, setInviteArbOpen] = useState(false);
  const [sessionArbAssignment, setSessionArbAssignment] =
    useState<ArbitratorAssignmentResponse | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Edit drawer state
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<CaseFormState | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editApiError, setEditApiError] = useState<ApiError | null>(null);
  const [editStatus, setEditStatus] = useState<ButtonStatus>("idle");

  const { data: caseData, isLoading, error, refetch } = useCaseDetail(caseId);
  const { data: assignmentHistory } = useAssignmentHistory(
    caseId,
    tab === "managers" && canReadHistory && Boolean(caseData)
  );
  const {
    data: declaration,
    isLoading: declLoading,
    error: declError,
    refetch: refetchDecl,
  } = useDeclaration(caseId, tab === "arbitrator" && Boolean(caseData));

  const isPostRegistration = Boolean(
    caseData &&
      !["DRAFT", "SUBMITTED", "UNDER_REVIEW", "RETURNED", "REJECTED"].includes(
        caseData.status
      )
  );
  const workflowQuery = useWorkflow(
    caseId,
    Boolean(caseData) && (tab === "workflow" || isPostRegistration)
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !caseData) {
    const apiErr = error ? parseApiError(error) : null;
    return (
      <div className="space-y-4">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to cases</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Case unavailable"
          message={apiErr?.message ?? "This case could not be found."}
          requestId={apiErr && apiErr.status >= 500 ? apiErr.requestId : null}
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-medium underline cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const c = caseData;
  const effectiveStage = workflowQuery.data?.current_stage ?? c.current_stage;
  const isDraftLike = c.status === "DRAFT" || c.status === "RETURNED";
  const isActiveOrPaused = c.status === "REGISTERED" || c.status === "PAUSED";
  const canEditCase =
    !c.is_archived &&
    c.status !== "REJECTED" &&
    ((isDraftLike && (canCreate || canReview)) || (!isDraftLike && canReview));
  const canSubmitCase = isDraftLike && canCreate;
  const canStartReview = c.status === "SUBMITTED" && canReview;
  const canDecideReview = c.status === "UNDER_REVIEW" && canReview;
  const canShowPause = c.status === "REGISTERED" && canPause;
  const canShowResume = c.status === "PAUSED" && canPause;
  const canShowArchiveActions = isActiveOrPaused && !c.is_archived;
  const canShowDelete =
    canSoftDelete && !c.is_archived && effectiveStage < 2;
  const hasPrimaryManager = c.active_assignments.some(
    (a) => a.assignment_role === "PRIMARY"
  );
  const hasSessionActiveArb =
    sessionArbAssignment?.status === "INVITED" ||
    sessionArbAssignment?.status === "ACCEPTED";
  const canInviteArbitrator =
    canAssignArbitrator &&
    isActiveOrPaused &&
    !c.is_archived &&
    !declaration &&
    !hasSessionActiveArb;

  function triggerVaultUpload(stageNo: number, docType: string) {
    setVaultUploadIntent({
      stageNo,
      docType,
      nonce: Date.now(),
    });
    setTab("vault");
  }

  function openEditDrawer() {
    setEditForm({
      title: c.title,
      dispute_category: c.dispute_category,
      loan_id: c.loan_id ?? "",
      claimant_org_id: c.claimant_org_id ?? "",
      claim_amount: c.claim_amount !== null ? String(c.claim_amount) : "",
      interest_rate: c.interest_rate !== null ? String(c.interest_rate) : "",
      currency: c.currency,
      agreement_date: c.agreement_date ?? "",
      default_date: c.default_date ?? "",
      seat_of_arbitration: c.seat_of_arbitration,
      language: c.language,
      description: c.description ?? "",
      parties: c.parties.map(partyResponseToForm),
    });
    setEditErrors({});
    setEditApiError(null);
    setEditStatus("idle");
    setEditOpen(true);
  }

  async function saveEdit() {
    if (!editForm) return;
    const errs = validateCaseForm(
      editForm,
      isDraftLike ? "draft" : "metadata_only"
    );
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }

    setEditErrors({});
    setEditApiError(null);
    setEditStatus("loading");

    try {
      await casesApi.updateCase(
        c.id,
        buildUpdatePayload(editForm, isDraftLike)
      );
      invalidateCases(c.id);
      setEditStatus("success");
      toast.success("Case updated.");
      setTimeout(() => setEditOpen(false), 240);
    } catch (err) {
      setEditStatus("idle");
      setEditApiError(parseApiError(err));
    }
  }

  async function handleQuickAction(kind: "submit" | "start-review") {
    setActionBusy(true);
    try {
      if (kind === "submit") {
        await casesApi.submitCase(c.id);
        toast.success("Case submitted for review.");
      } else {
        await casesApi.startReview(c.id);
        toast.success("Review started.");
      }
      invalidateCases(c.id);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function executeReasonModal(reason: string) {
    if (!reasonModal) return;

    switch (reasonModal.type) {
      case "approve": {
        const res = await casesApi.approveReview(c.id, reason);
        invalidateCases(c.id);
        if (res.respondent_account_warning) {
          toast.warning(res.respondent_account_warning, { duration: 7000 });
        } else {
          toast.success(`Case registered as ${res.case_no ?? "Active"}.`);
        }
        return;
      }
      case "return":
        await casesApi.returnReview(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case returned for updates.");
        return;
      case "reject":
        await casesApi.rejectReview(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case rejected.");
        return;
      case "pause":
        await casesApi.pauseCase(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case put on hold.");
        return;
      case "resume":
        await casesApi.resumeCase(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case resumed.");
        return;
      case "withdraw":
        await casesApi.withdrawCase(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case withdrawn and archived.");
        return;
      case "settle":
        await casesApi.settleCase(c.id, reason);
        invalidateCases(c.id);
        toast.success("Case marked settled and archived.");
        return;
      case "unassign":
        await casesApi.unassignManager(c.id, reasonModal.assignment.id, reason);
        invalidateCases(c.id);
        toast.success("Case manager removed.");
        return;
      case "delete":
        await casesApi.softDeleteCase(c.id, reason);
        invalidateCases();
        toast.success("Case deleted.");
        router.replace("/cases");
        return;
    }
  }

  const reasonCopy = (() => {
    if (!reasonModal) return null;
    switch (reasonModal.type) {
      case "approve":
        return {
          title: "Approve & register case",
          subtitle:
            "Assigns the official case number and moves the case to Stage 01.",
          fieldLabel: "Review notes (optional)",
          confirmLabel: "Approve & register",
          confirmVariant: "primary" as const,
          required: false,
        };
      case "return":
        return {
          title: "Return for updates",
          subtitle:
            "Explain what needs correction before the case can be resubmitted.",
          fieldLabel: "Correction notes",
          confirmLabel: "Return case",
          confirmVariant: "secondary" as const,
          required: true,
        };
      case "reject":
        return {
          title: "Reject case",
          subtitle:
            "This closes the submission permanently. Provide a clear reason.",
          fieldLabel: "Rejection reason",
          confirmLabel: "Reject case",
          confirmVariant: "danger" as const,
          required: true,
        };
      case "pause":
        return {
          title: "Put case on hold",
          subtitle: "Freezes timelines until you resume this case.",
          fieldLabel: "Hold reason",
          confirmLabel: "Pause case",
          confirmVariant: "secondary" as const,
          required: true,
        };
      case "resume":
        return {
          title: "Resume case",
          subtitle: "Restarts the case timeline from where it paused.",
          fieldLabel: "Resume reason",
          confirmLabel: "Resume case",
          confirmVariant: "primary" as const,
          required: true,
        };
      case "withdraw":
        return {
          title: "Withdraw case",
          subtitle: "Moves this case into read-only archived status.",
          fieldLabel: "Withdrawal reason",
          confirmLabel: "Withdraw & archive",
          confirmVariant: "danger" as const,
          required: true,
        };
      case "settle":
        return {
          title: "Settle case",
          subtitle:
            "Marks this dispute resolved by settlement and archives the record.",
          fieldLabel: "Settlement note",
          confirmLabel: "Settle & archive",
          confirmVariant: "primary" as const,
          required: true,
        };
      case "unassign":
        return {
          title: "Remove case manager",
          subtitle: `Remove ${reasonModal.assignment.manager_full_name ?? reasonModal.assignment.manager_staff_code ?? "manager"} from this case.`,
          fieldLabel: "Reason",
          confirmLabel: "Remove manager",
          confirmVariant: "danger" as const,
          required: true,
          maxLength: 1000,
        };
      case "delete":
        return {
          title: "Delete mistaken entry",
          subtitle:
            "Only allowed before Stage 02. This hides the record from active lists.",
          fieldLabel: "Deletion reason",
          confirmLabel: "Delete case",
          confirmVariant: "danger" as const,
          required: true,
        };
    }
  })();

  return (
    <div className="space-y-6">
      {/* Top Navigation & Case Header */}
      <div className="space-y-4">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
          <span>Back to cases</span>
        </Link>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink">
                    {c.case_no ?? "Draft Case"}
                  </span>
                  <CaseStatusBadge
                    status={c.status}
                    isPaused={c.is_sla_paused}
                  />
                  {c.is_archived && (
                    <Badge variant="dark" size="sm">
                      Archived
                    </Badge>
                  )}
                  {c.client_serial_no && (
                    <Badge variant="neutral" size="sm">
                      <span className="font-mono">{c.client_serial_no}</span>
                    </Badge>
                  )}
                  {c.loan_id && (
                    <Badge variant="neutral" size="sm">
                      <span className="font-mono">Loan: {c.loan_id}</span>
                    </Badge>
                  )}
                </div>

                <h2 className="text-xl font-medium tracking-[-0.02em] text-ink sm:text-[24px]">
                  {c.title}
                </h2>

                <p className="text-xs text-ink-muted">
                  {c.dispute_category} · {c.seat_of_arbitration} · {c.language}
                </p>
              </div>

              <div className="shrink-0 text-left lg:text-right">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                  Claim amount
                </p>
                <p className="mt-1 text-2xl font-medium tracking-[-0.02em] tabular-nums text-ink">
                  {formatCurrency(c.claim_amount, c.currency)}
                </p>
                {c.interest_rate !== null && (
                  <p className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
                    {c.interest_rate}% interest
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-border/80 pt-5">
              <CaseStageRail
                currentStage={effectiveStage}
                isPaused={c.is_sla_paused}
                isArchived={c.is_archived}
              />
            </div>
          </div>

          {/* Context-Aware Action Bar */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border bg-canvas/60 px-5 py-3 sm:px-6">
            {canEditCase && (
              <Button variant="secondary" size="sm" onClick={openEditDrawer}>
                <Pencil strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
            )}
            {canSubmitCase && (
              <Button
                size="sm"
                loading={actionBusy}
                onClick={() => void handleQuickAction("submit")}
              >
                <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Submit for review</span>
              </Button>
            )}
            {canStartReview && (
              <Button
                size="sm"
                loading={actionBusy}
                onClick={() => void handleQuickAction("start-review")}
              >
                Start review
              </Button>
            )}
            {canDecideReview && (
              <>
                <Button
                  size="sm"
                  onClick={() => setReasonModal({ type: "approve" })}
                >
                  Approve &amp; register
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReasonModal({ type: "return" })}
                >
                  Return
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setReasonModal({ type: "reject" })}
                >
                  Reject
                </Button>
              </>
            )}
            {canShowPause && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReasonModal({ type: "pause" })}
              >
                Put on hold
              </Button>
            )}
            {canShowResume && (
              <Button
                size="sm"
                onClick={() => setReasonModal({ type: "resume" })}
              >
                Resume case
              </Button>
            )}
            {canShowArchiveActions && canSettle && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReasonModal({ type: "settle" })}
              >
                Settle
              </Button>
            )}
            {canShowArchiveActions && canWithdraw && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setReasonModal({ type: "withdraw" })}
              >
                Withdraw
              </Button>
            )}
            {canShowDelete && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto text-red-700 hover:bg-red-50 hover:text-red-800"
                onClick={() => setReasonModal({ type: "delete" })}
              >
                <Trash2 strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Delete</span>
              </Button>
            )}
          </div>
        </section>
      </div>

      {/* Status Alert Banners */}
      {c.respondent_account_warning && (
        <AlertBanner
          variant="warning"
          title="Borrower account note"
          message={c.respondent_account_warning}
        />
      )}
      {c.is_sla_paused && c.pause_reason && (
        <AlertBanner
          variant="warning"
          title="Case is on hold"
          message={`Reason: ${c.pause_reason}${c.paused_at ? ` (${formatIST(c.paused_at)})` : ""}`}
        />
      )}
      {c.status === "RETURNED" && c.review_notes && (
        <AlertBanner
          variant="info"
          title="Returned for updates"
          message={c.review_notes}
        />
      )}
      {c.is_archived && c.closure_reason && (
        <AlertBanner
          variant="locked"
          title={`Archived · ${c.closure_type?.replace("_", " ") ?? c.status}`}
          message={c.closure_reason}
        />
      )}

      {/* Workspace Tabs */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div
          role="tablist"
          aria-label="Case sections"
          className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 sm:px-6"
        >
          {(
            [
              { id: "overview", label: "Overview & timeline" },
              { id: "workflow", label: "Workflow (11)" },
              { id: "vault", label: "Case Vault" },
              { id: "parties", label: `Parties (${c.parties.length})` },
              {
                id: "managers",
                label: `Managers (${c.active_assignments.length})`,
              },
              { id: "arbitrator", label: "Arbitrator & neutrality" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative shrink-0 px-3.5 py-3.5 text-xs font-medium transition-colors cursor-pointer",
                  active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                <span>{t.label}</span>
                {active && (
                  <motion.span
                    layoutId="case-detail-tab-bar"
                    transition={{ duration: 0.22, ease: EASE_SLEEK }}
                    className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-gold"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            {tab === "overview" && (
              <motion.div
                key="tab-overview"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
                className="grid grid-cols-1 gap-8 lg:grid-cols-12"
              >
                <div className="space-y-6 lg:col-span-7">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-xs sm:grid-cols-3">
                    <div>
                      <dt className="text-ink-muted">Agreement date</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.agreement_date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Default date</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.default_date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Registered on</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.registered_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Submitted on</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.submitted_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Created</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.created_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Last updated</dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatISTDate(c.updated_at)}
                      </dd>
                    </div>
                  </dl>

                  {c.description && (
                    <div className="border-t border-border/80 pt-5">
                      <h3 className="text-xs font-semibold text-ink">
                        Summary
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-muted">
                        {c.description}
                      </p>
                    </div>
                  )}

                  {c.review_notes && (
                    <div className="border-t border-border/80 pt-5">
                      <h3 className="text-xs font-semibold text-ink">
                        Review notes
                      </h3>
                      <p className="mt-2 rounded-xl border border-border bg-canvas/60 px-4 py-3 text-xs leading-relaxed text-ink-muted">
                        {c.review_notes}
                      </p>
                    </div>
                  )}
                </div>

                <div className="border-t border-border/80 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                  <h3 className="text-xs font-semibold text-ink">
                    Status timeline
                  </h3>
                  <ol className="mt-4 space-y-4">
                    {c.status_history.map((h) => {
                      const label =
                        CASE_STATUS_META[h.to_status as CaseStatus]?.label ??
                        h.to_status;
                      return (
                        <li
                          key={h.id}
                          className="relative border-l border-border pl-4 text-xs"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-gold"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-ink">
                              {label}
                            </span>
                            {h.actor_staff_code_snapshot && (
                              <span className="font-mono text-[10px] text-ink-muted">
                                {h.actor_staff_code_snapshot}
                              </span>
                            )}
                          </div>
                          {h.reason && (
                            <p className="mt-0.5 leading-relaxed text-ink-muted">
                              {h.reason}
                            </p>
                          )}
                          <p className="mt-0.5 text-[10px] tabular-nums text-ink-muted/80">
                            {formatIST(h.created_at)}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </motion.div>
            )}

            {tab === "workflow" && (
              <motion.div
                key="tab-workflow"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
              >
                <WorkflowBoard
                  caseId={c.id}
                  caseStatus={c.status}
                  isCasePaused={c.is_sla_paused}
                  isCaseArchived={c.is_archived}
                  onNeedsDeclaration={() => setTab("arbitrator")}
                  onUploadDoc={triggerVaultUpload}
                />
              </motion.div>
            )}

            {tab === "vault" && (
              <motion.div
                key="tab-vault"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
              >
                <CaseVaultBoard
                  caseId={c.id}
                  uploadIntent={vaultUploadIntent}
                  onNeedsDeclaration={() => setTab("arbitrator")}
                />
              </motion.div>
            )}

            {tab === "parties" && (
              <motion.div
                key="tab-parties"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
              >
                {c.parties.length === 0 ? (
                  <p className="py-8 text-center text-xs text-ink-muted">
                    No parties added yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {c.parties.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-border bg-canvas/55 p-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-ink">
                              {p.full_name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {PARTY_ROLE_LABELS[p.party_role]}
                            </p>
                          </div>
                          {p.is_primary && (
                            <Badge variant="gold" size="sm">
                              Primary
                            </Badge>
                          )}
                        </div>
                        <div className="mt-3 space-y-1 text-[11px] text-ink-muted">
                          {p.email && <p>{p.email}</p>}
                          {p.phone && <p className="tabular-nums">{p.phone}</p>}
                          {p.address && <p>{p.address}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {tab === "managers" && (
              <motion.div
                key="tab-managers"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-ink-muted">
                    {canAssign && isActiveOrPaused && !c.is_archived
                      ? "Assign or update case managers handling this docket."
                      : "Active managers assigned to this case."}
                  </p>

                  {canAssign && isActiveOrPaused && !c.is_archived && (
                    <div className="flex items-center gap-2">
                      {hasPrimaryManager && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setAssignModal("reassign")}
                        >
                          <Users strokeWidth={1.5} className="h-3.5 w-3.5" />
                          <span>Reassign primary</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => setAssignModal("assign")}
                      >
                        <UserPlus strokeWidth={1.5} className="h-3.5 w-3.5" />
                        <span>Assign manager</span>
                      </Button>
                    </div>
                  )}
                </div>

                {c.active_assignments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-canvas/50 px-4 py-8 text-center text-xs text-ink-muted">
                    No active case manager assigned yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-canvas/40">
                    {c.active_assignments.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-ink">
                              {a.manager_full_name ?? "Case Manager"}
                            </span>
                            <Badge
                              variant={
                                a.assignment_role === "PRIMARY"
                                  ? "gold"
                                  : "neutral"
                              }
                              size="sm"
                            >
                              {ASSIGNMENT_ROLE_LABELS[a.assignment_role]}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {a.manager_staff_code && (
                              <span className="mr-2 font-mono">
                                {a.manager_staff_code}
                              </span>
                            )}
                            Assigned {formatISTDate(a.assigned_at)} · {a.reason}
                          </p>
                        </div>

                        {canAssign && !c.is_archived && (
                          <button
                            type="button"
                            onClick={() =>
                              setReasonModal({ type: "unassign", assignment: a })
                            }
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-50 cursor-pointer"
                          >
                            <UserMinus strokeWidth={1.5} className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canReadHistory &&
                  assignmentHistory &&
                  assignmentHistory.length > 0 && (
                    <div className="border-t border-border/80 pt-5">
                      <h3 className="text-xs font-semibold text-ink">
                        Assignment history
                      </h3>
                      <div className="mt-3 divide-y divide-border/70 rounded-xl border border-border">
                        {assignmentHistory.map((h) => (
                          <div
                            key={h.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[11px]"
                          >
                            <div>
                              <span className="font-medium text-ink">
                                {h.manager_full_name ?? "Case Manager"}
                              </span>
                              {h.manager_staff_code && (
                                <span className="ml-1.5 font-mono text-ink-muted">
                                  ({h.manager_staff_code})
                                </span>
                              )}
                              <span className="ml-2 text-ink-muted">
                                {ASSIGNMENT_ROLE_LABELS[h.assignment_role]}
                              </span>
                              {!h.is_active && h.unassign_reason && (
                                <p className="mt-0.5 text-ink-muted">
                                  Removed: {h.unassign_reason}
                                </p>
                              )}
                            </div>
                            <span className="tabular-nums text-ink-muted">
                              {formatISTDate(h.assigned_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </motion.div>
            )}

            {tab === "arbitrator" && (
              <motion.div
                key="tab-arbitrator"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SLEEK }}
                className="space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted">
                      {declaration
                        ? "The Section 12(1) impartiality declaration is signed and on file."
                        : "Invite an empanelled neutral. The Case Vault stays locked for the arbitrator until their Section 12(1) declaration is uploaded."}
                    </p>
                  </div>

                  {canInviteArbitrator && (
                    <Button size="sm" onClick={() => setInviteArbOpen(true)}>
                      <UserPlus strokeWidth={1.5} className="h-3.5 w-3.5" />
                      <span>Invite arbitrator</span>
                    </Button>
                  )}
                </div>

                {sessionArbAssignment && !declaration && (
                  <div className="rounded-xl border border-gold/30 bg-gold-soft/55 p-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">
                            Invitation recorded
                          </span>
                          <ArbitratorAssignmentBadge
                            status={sessionArbAssignment.status}
                          />
                          <Badge
                            variant={
                              sessionArbAssignment.vault_unlocked
                                ? "success"
                                : "neutral"
                            }
                            size="sm"
                          >
                            {sessionArbAssignment.vault_unlocked
                              ? "Vault unlocked"
                              : "Vault locked"}
                          </Badge>
                        </div>

                        <p className="break-all font-mono text-[11px] text-ink-muted">
                          Arbitrator ID:{" "}
                          {sessionArbAssignment.arbitrator_user_id}
                        </p>

                        {sessionArbAssignment.expertise_matched && (
                          <p className="text-[11px] text-ink-muted">
                            Expertise matched:{" "}
                            <span className="font-medium text-ink">
                              {sessionArbAssignment.expertise_matched}
                            </span>
                          </p>
                        )}

                        {sessionArbAssignment.reason && (
                          <p className="pt-0.5 text-[11px] text-ink-muted">
                            Note: {sessionArbAssignment.reason}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {declError && (
                  <AlertBanner
                    variant="error"
                    title="Could not check declaration status"
                    message={parseApiError(declError).message}
                    action={
                      <button
                        type="button"
                        onClick={() => void refetchDecl()}
                        className="font-medium underline cursor-pointer"
                      >
                        Retry
                      </button>
                    }
                  />
                )}

                {declLoading ? (
                  <Skeleton className="h-44 w-full rounded-2xl border border-border" />
                ) : declaration ? (
                  <NeutralityDeclarationCard
                    declaration={declaration}
                    showStorageRef={canReadHistory}
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-border bg-canvas/50 px-5 py-10 text-center">
                    <Scale
                      strokeWidth={1.5}
                      className="mx-auto h-5 w-5 text-ink-muted"
                    />
                    <p className="mt-3 text-sm font-medium text-ink">
                      No signed Section 12(1) declaration yet
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
                      {!isActiveOrPaused
                        ? "Arbitrators can be invited once this case is registered."
                        : "Once an invited arbitrator accepts and uploads their signed declaration, the SHA-256 fingerprint and disclosure timestamps will appear here."}
                    </p>
                    {canInviteArbitrator && (
                      <div className="mt-5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setInviteArbOpen(true)}
                        >
                          Invite arbitrator
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Edit Case Slide-Over Drawer */}
      <Modal
        open={editOpen}
        onClose={editStatus === "loading" ? () => {} : () => setEditOpen(false)}
        variant="drawer"
        title="Edit case"
        subtitle={
          isDraftLike
            ? "Update case details and parties before submitting."
            : "Loan ID, organization, and parties are locked after registration."
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={editStatus === "loading"}
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={editStatus}
              loadingText="Saving..."
              successText="Saved"
              onClick={() => void saveEdit()}
            >
              Save changes
            </Button>
          </>
        }
      >
        {editForm && (
          <div className="space-y-6">
            {editApiError && (
              <AlertBanner
                variant="error"
                title="Could not save changes"
                message={editApiError.message}
              />
            )}

            <CaseCoreFields
              form={editForm}
              onChange={(patch) =>
                setEditForm((prev) => (prev ? { ...prev, ...patch } : prev))
              }
              errors={editErrors}
              lockImmutable={!isDraftLike}
              disabled={editStatus !== "idle"}
            />

            {isDraftLike && (
              <div className="border-t border-border pt-6">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Parties
                </h3>
                <CasePartiesEditor
                  parties={editForm.parties}
                  onChange={(parties) =>
                    setEditForm((prev) => (prev ? { ...prev, parties } : prev))
                  }
                  errors={editErrors}
                  disabled={editStatus !== "idle"}
                />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Shared Reason Modal */}
      {reasonCopy && (
        <ReasonModal
          open={Boolean(reasonModal)}
          onClose={() => setReasonModal(null)}
          title={reasonCopy.title}
          subtitle={reasonCopy.subtitle}
          fieldLabel={reasonCopy.fieldLabel}
          confirmLabel={reasonCopy.confirmLabel}
          confirmVariant={reasonCopy.confirmVariant}
          required={reasonCopy.required}
          maxLength={reasonCopy.maxLength}
          onConfirm={executeReasonModal}
        />
      )}

      {/* Assign / Reassign Case Manager Modal */}
      <ManagerAssignmentModal
        open={Boolean(assignModal)}
        mode={assignModal ?? "assign"}
        caseId={c.id}
        onClose={() => setAssignModal(null)}
        onSuccess={() => {
          invalidateCases(c.id);
          toast.success(
            assignModal === "reassign"
              ? "Primary manager reassigned."
              : "Case manager assigned."
          );
        }}
      />

      {/* Invite Arbitrator Modal */}
      <InviteArbitratorModal
        open={inviteArbOpen}
        caseId={c.id}
        defaultExpertise={c.dispute_category}
        onClose={() => setInviteArbOpen(false)}
        onInvited={(assignment) => {
          setSessionArbAssignment(assignment);
          toast.success("Arbitrator invitation sent.");
        }}
      />
    </div>
  );
}