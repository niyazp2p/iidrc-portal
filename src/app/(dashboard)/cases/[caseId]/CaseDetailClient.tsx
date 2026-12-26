"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Folder,
  FolderLock,
  ListChecks,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Scale,
  Send,
  ShieldCheck,
  Trash2,
  UserMinus,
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
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { ManagerAssignmentModal } from "@/components/cases/ManagerAssignmentModal";
import { Modal } from "@/components/cases/Modal";
import { ReasonModal } from "@/components/cases/ReasonModal";
import { UnifiedStageFlow } from "@/components/cases/UnifiedStageFlow";
import { NoticeDispatchDrawer } from "@/components/notices/NoticeDispatchDrawer";
import { CaseVaultBoard } from "@/components/vault/CaseVaultBoard";
import { VaultUploadModal } from "@/components/vault/VaultUploadModal";
import { useDeclaration } from "@/hooks/useArbitrators";
import {
  useAssignmentHistory,
  useCaseDetail,
  useInvalidateCases,
} from "@/hooks/useCases";
import { useInvalidateVault, useVaultOverview } from "@/hooks/useVault";
import { useInvalidateWorkflow, useWorkflow } from "@/hooks/useWorkflow";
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

type WorkspaceView = "journey" | "vault";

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
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const invalidateCases = useInvalidateCases();
  const invalidateWorkflow = useInvalidateWorkflow();
  const invalidateVault = useInvalidateVault();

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

  const [view, setView] = useState<WorkspaceView>("journey");
  const [moreOpen, setMoreOpen] = useState(false);

  // In-place upload modal (never forces a tab switch)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadStageNo, setUploadStageNo] = useState(1);
  const [uploadDocType, setUploadDocType] = useState("EVIDENCE");
  const [noticeDrawerOpen, setNoticeDrawerOpen] = useState(false);
  const [noticeStageNo, setNoticeStageNo] = useState(2);

  const [reasonModal, setReasonModal] = useState<ActiveReasonAction>(null);
  const [assignModal, setAssignModal] = useState<null | "assign" | "reassign">(
    null
  );
  const [inviteArbOpen, setInviteArbOpen] = useState(false);
  const [declModalOpen, setDeclModalOpen] = useState(false);
  const [sessionArbAssignment, setSessionArbAssignment] =
    useState<ArbitratorAssignmentResponse | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Edit drawer state
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<CaseFormState | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editApiError, setEditApiError] = useState<ApiError | null>(null);
  const [editStatus, setEditStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!moreOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  const { data: caseData, isLoading, error, refetch } = useCaseDetail(caseId);
  const vaultQuery = useVaultOverview(caseId);
  const { data: declaration } = useDeclaration(caseId, Boolean(caseData));
  const { data: assignmentHistory } = useAssignmentHistory(
    caseId,
    view === "vault" && canReadHistory && Boolean(caseData)
  );

  const isPostRegistration = Boolean(
    caseData &&
      !["DRAFT", "SUBMITTED", "UNDER_REVIEW", "RETURNED", "REJECTED"].includes(
        caseData.status
      )
  );
  const workflowQuery = useWorkflow(
    caseId,
    Boolean(caseData) && isPostRegistration
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-10 w-72 rounded-full" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 w-full rounded-2xl lg:col-span-8" />
          <Skeleton className="h-80 w-full rounded-2xl lg:col-span-4" />
        </div>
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
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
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
              className="font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const c = caseData;
  const bulkFolderId = (c as { bulk_folder_id?: string | null }).bulk_folder_id;
  const effectiveStage = workflowQuery.data?.current_stage ?? c.current_stage;
  const isDraftLike = c.status === "DRAFT" || c.status === "RETURNED";
  const isActiveOrPaused = c.status === "REGISTERED" || c.status === "PAUSED";
  const isVaultLocked = Boolean(vaultQuery.data?.is_locked);
  const vaultDocCount = vaultQuery.data?.total_documents ?? 0;
  const primaryRespondent =
  c.parties.find((p) => p.party_role === "RESPONDENT" && p.is_primary) ??
  c.parties.find((p) => p.party_role === "RESPONDENT") ??
  null;

const allVaultDocs = (vaultQuery.data?.stages ?? []).flatMap((s) =>
  s.documents.map((d) => ({
    id: d.id,
    original_filename: d.original_filename,
    doc_type: d.doc_type,
    stage_no: d.stage_no,
  }))
);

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
  const canShowDelete = canSoftDelete && !c.is_archived && effectiveStage < 2;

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

  const overflowActions: Array<{
    label: string;
    danger?: boolean;
    onClick: () => void;
  }> = [];
  if (canDecideReview) {
    overflowActions.push({
      label: "Return for updates",
      onClick: () => setReasonModal({ type: "return" }),
    });
    overflowActions.push({
      label: "Reject case",
      danger: true,
      onClick: () => setReasonModal({ type: "reject" }),
    });
  }
  if (canShowPause) {
    overflowActions.push({
      label: "Put on hold",
      onClick: () => setReasonModal({ type: "pause" }),
    });
  }
  if (canShowArchiveActions && canSettle) {
    overflowActions.push({
      label: "Settle & archive",
      onClick: () => setReasonModal({ type: "settle" }),
    });
  }
  if (canShowArchiveActions && canWithdraw) {
    overflowActions.push({
      label: "Withdraw & archive",
      danger: true,
      onClick: () => setReasonModal({ type: "withdraw" }),
    });
  }
  if (canShowDelete) {
    overflowActions.push({
      label: "Delete mistaken entry",
      danger: true,
      onClick: () => setReasonModal({ type: "delete" }),
    });
  }

  function openUploadModal(stageNo: number, docType: string) {
    setUploadStageNo(Math.min(11, Math.max(1, stageNo)));
    setUploadDocType(docType);
    setUploadOpen(true);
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
        invalidateWorkflow(c.id);
        toast.success(`Case registered as ${res.case_no ?? "Active"}.`);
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
            "Assigns the official case number and unlocks the 11-stage workflow.",
          fieldLabel: "Review notes (optional)",
          confirmLabel: "Approve & register",
          confirmVariant: "primary" as const,
          required: false,
        };
      case "return":
        return {
          title: "Return for updates",
          subtitle: "Explain what needs correction before resubmission.",
          fieldLabel: "Correction notes",
          confirmLabel: "Return case",
          confirmVariant: "secondary" as const,
          required: true,
        };
      case "reject":
        return {
          title: "Reject case",
          subtitle: "Closes the submission permanently. Provide a clear reason.",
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
          subtitle: "Marks this dispute resolved by settlement and archives it.",
          fieldLabel: "Settlement note",
          confirmLabel: "Settle & archive",
          confirmVariant: "primary" as const,
          required: true,
        };
      case "unassign":
        return {
          title: "Remove case manager",
          subtitle: `Remove ${reasonModal.assignment.manager_full_name ?? "manager"} from this case.`,
          fieldLabel: "Reason",
          confirmLabel: "Remove manager",
          confirmVariant: "danger" as const,
          required: true,
          maxLength: 1000,
        };
      case "delete":
        return {
          title: "Delete mistaken entry",
          subtitle: "Only allowed before Stage 02. Hides the record.",
          fieldLabel: "Deletion reason",
          confirmLabel: "Delete case",
          confirmVariant: "danger" as const,
          required: true,
        };
    }
  })();

  return (
    <div className="space-y-5">
      {/* Compact Header Card */}
      <div className="space-y-3">
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to cases</span>
        </Link>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-soft sm:px-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start lg:gap-6">
            <div className="min-w-0 flex-1 space-y-1.5">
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
                {bulkFolderId && (
                  <Link
                    href={`/imports/folders/${bulkFolderId}`}
                    className="inline-flex items-center"
                  >
                    <Badge variant="gold" size="sm">
                      <Folder className="h-2.5 w-2.5" />
                      <span>Bulk folder</span>
                    </Badge>
                  </Link>
                )}
                {c.loan_id && (
                  <Badge variant="neutral" size="sm">
                    <span className="font-mono">Loan: {c.loan_id}</span>
                  </Badge>
                )}
              </div>

              <h1 className="break-words text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[23px]">
                {c.title}
              </h1>

              <p className="text-xs text-ink-muted">
                {c.dispute_category} · {c.seat_of_arbitration} · {c.language}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-3 border-t border-border/80 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
              <div className="text-left lg:text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Claim amount
                </p>
                <p className="text-xl font-semibold tracking-[-0.02em] tabular-nums text-ink sm:text-2xl">
                  {formatCurrency(c.claim_amount, c.currency)}
                </p>
              </div>

              {/* Clean Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                {canSubmitCase && (
                  <Button
                    size="sm"
                    loading={actionBusy}
                    onClick={() => void handleQuickAction("submit")}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Submit</span>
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
                  <Button
                    size="sm"
                    onClick={() => setReasonModal({ type: "approve" })}
                  >
                    Approve &amp; register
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
                {canEditCase && (
                  <Button variant="secondary" size="sm" onClick={openEditDrawer}>
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                )}

                {overflowActions.length > 0 && (
                  <div ref={moreMenuRef} className="relative">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="More actions"
                      aria-haspopup="menu"
                      aria-expanded={moreOpen}
                      onClick={() => setMoreOpen((v) => !v)}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                    <AnimatePresence>
                      {moreOpen && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.14, ease: EASE_SLEEK }}
                          className="absolute left-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-xl ring-1 ring-ink/[0.05] sm:left-auto sm:right-0"
                        >
                          {overflowActions.map((act) => (
                            <button
                              key={act.label}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMoreOpen(false);
                                act.onClick();
                              }}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                                act.danger
                                  ? "text-red-700 hover:bg-red-50"
                                  : "text-ink hover:bg-canvas"
                              )}
                            >
                              {act.danger && (
                                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{act.label}</span>
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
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

      {/* Workspace View Switcher (positioned above the grid so both columns align at the top) */}
      <div className="flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Case view"
          className="inline-flex rounded-full border border-border bg-surface p-1 text-xs font-semibold shadow-soft"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "journey"}
            onClick={() => setView("journey")}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition-colors cursor-pointer",
              view === "journey"
                ? "text-ink"
                : "text-ink-muted hover:text-ink"
            )}
          >
            {view === "journey" && (
              <motion.span
                layoutId="case-view-pill"
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
                className="absolute inset-0 rounded-full border border-gold/40 bg-gold-soft"
              />
            )}
            <ListChecks className="relative z-10 h-3.5 w-3.5 shrink-0 text-gold-hover" />
            <span className="relative z-10 whitespace-nowrap">
              Case Journey
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === "vault"}
            onClick={() => setView("vault")}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition-colors cursor-pointer",
              view === "vault" ? "text-ink" : "text-ink-muted hover:text-ink"
            )}
          >
            {view === "vault" && (
              <motion.span
                layoutId="case-view-pill"
                transition={{ duration: 0.2, ease: EASE_SLEEK }}
                className="absolute inset-0 rounded-full border border-gold/40 bg-gold-soft"
              />
            )}
            <FolderLock className="relative z-10 h-3.5 w-3.5 shrink-0 text-gold-hover" />
            <span className="relative z-10 whitespace-nowrap tabular-nums">
              Vault &amp; History ({vaultDocCount})
            </span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Primary Sequential Journey (8 cols) */}
        <div className="min-w-0 lg:col-span-8">
          <AnimatePresence mode="wait" initial={false}>
            {view === "journey" ? (
              <motion.div
                key="view-journey"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_SLEEK }}
              >
                {!isPostRegistration ? (
                  <div className="rounded-2xl border border-border bg-surface p-6 text-center shadow-soft sm:p-8">
                    <CaseStatusBadge status={c.status} size="md" />
                    <h2 className="mt-3 text-base font-semibold text-ink">
                      {c.status === "DRAFT"
                        ? "Draft — ready to submit"
                        : c.status === "SUBMITTED"
                          ? "Submitted — waiting for review"
                          : c.status === "UNDER_REVIEW"
                            ? "Currently under registry review"
                            : c.status === "RETURNED"
                              ? "Returned — updates needed"
                              : "Submission closed"}
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-muted">
                      The 11-stage sequential workflow unlocks automatically
                      once this case is approved and registered. Review the
                      parties and details on the right, then take the next step
                      below.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      {canSubmitCase && (
                        <Button
                          size="md"
                          loading={actionBusy}
                          onClick={() => void handleQuickAction("submit")}
                        >
                          <Send className="h-4 w-4" />
                          <span>Submit for review</span>
                        </Button>
                      )}
                      {canStartReview && (
                        <Button
                          size="md"
                          loading={actionBusy}
                          onClick={() => void handleQuickAction("start-review")}
                        >
                          Start review
                        </Button>
                      )}
                      {canDecideReview && (
                        <Button
                          size="md"
                          onClick={() => setReasonModal({ type: "approve" })}
                        >
                          Approve &amp; register
                        </Button>
                      )}
                      {canEditCase && (
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={openEditDrawer}
                        >
                          <Pencil className="h-4 w-4" />
                          <span>Edit details</span>
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <UnifiedStageFlow
                    caseId={c.id}
                    caseStatus={c.status}
                    isCasePaused={c.is_sla_paused}
                    isCaseArchived={c.is_archived}
                    workflow={workflowQuery.data}
                    workflowLoading={workflowQuery.isLoading}
                    workflowError={workflowQuery.error}
                    onRetryWorkflow={() => void workflowQuery.refetch()}
                    vaultStages={vaultQuery.data?.stages ?? []}
                    isVaultLocked={isVaultLocked}
                    declaration={declaration}
                    sessionArbAssignment={sessionArbAssignment}
                    canInviteArbitrator={canInviteArbitrator}
                    onInviteArbitrator={() => setInviteArbOpen(true)}
                    onViewDeclaration={() => setDeclModalOpen(true)}
                    onOpenUpload={openUploadModal}
                    onOpenNoticeDispatch={(stageNo) => {
                          setNoticeStageNo(stageNo);
                          setNoticeDrawerOpen(true);
                        }}
                  />
                )}
              </motion.div>
            ) : (
              <motion.div
                key="view-vault"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_SLEEK }}
                className="space-y-6"
              >
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
                  <CaseVaultBoard
                    caseId={c.id}
                    onNeedsDeclaration={() => {
                      setView("journey");
                    }}
                  />
                </div>

                {/* Status Timeline */}
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    Status timeline
                  </h2>
                  <ol className="ml-1 mt-4 space-y-5 border-l border-border pl-4">
                    {c.status_history.map((h) => {
                      const label =
                        CASE_STATUS_META[h.to_status as CaseStatus]?.label ??
                        h.to_status;
                      return (
                        <li key={h.id} className="relative text-xs">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[20.5px] top-1 h-2 w-2 rounded-full bg-gold"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-ink">
                              {label}
                            </span>
                            {h.actor_staff_code_snapshot && (
                              <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                                {h.actor_staff_code_snapshot}
                              </span>
                            )}
                          </div>
                          {h.reason && (
                            <p className="mt-0.5 break-words text-ink-muted">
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

                {/* Assignment History */}
                {canReadHistory &&
                  assignmentHistory &&
                  assignmentHistory.length > 0 && (
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
                      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        Assignment history
                      </h2>
                      <div className="mt-3 divide-y divide-border/70 rounded-xl border border-border">
                        {assignmentHistory.map((h) => (
                          <div
                            key={h.id}
                            className="flex items-start justify-between gap-3 px-4 py-2.5 text-[11px]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2">
                                <span className="font-semibold text-ink">
                                  {h.manager_full_name ?? "Case Manager"}
                                </span>
                                <span className="text-ink-muted">
                                  {ASSIGNMENT_ROLE_LABELS[h.assignment_role]}
                                </span>
                              </div>
                              {!h.is_active && h.unassign_reason && (
                                <p className="mt-0.5 break-words text-ink-muted">
                                  Removed: {h.unassign_reason}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 tabular-nums text-ink-muted">
                              {formatISTDate(h.assigned_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Persistent Context Sidebar (4 cols) */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          {/* People & Assignments */}
          <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Assignments
            </h2>

            <div className="mt-3.5 space-y-4">
              {/* Case Managers */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">Case Manager</span>
                  {canAssign && isActiveOrPaused && !c.is_archived && (
                    <button
                      type="button"
                      onClick={() =>
                        setAssignModal(hasPrimaryManager ? "reassign" : "assign")
                      }
                      className="shrink-0 text-[11px] font-semibold text-gold-hover hover:text-ink cursor-pointer"
                    >
                      {hasPrimaryManager ? "Reassign" : "+ Assign"}
                    </button>
                  )}
                </div>

                {c.active_assignments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-canvas/50 px-3 py-2 text-xs text-ink-muted">
                    Unassigned
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {c.active_assignments.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas/50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">
                            {a.manager_full_name ?? "Case Manager"}
                          </p>
                          <p className="truncate text-[10.5px] text-ink-muted">
                            {a.manager_staff_code
                              ? `${a.manager_staff_code} · `
                              : ""}
                            {ASSIGNMENT_ROLE_LABELS[a.assignment_role]}
                          </p>
                        </div>
                        {canAssign && !c.is_archived && (
                          <button
                            type="button"
                            aria-label="Remove manager"
                            onClick={() =>
                              setReasonModal({ type: "unassign", assignment: a })
                            }
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Arbitrator */}
              <div className="space-y-2 border-t border-border/80 pt-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">Arbitrator</span>
                  {declaration ? (
                    <button
                      type="button"
                      onClick={() => setDeclModalOpen(true)}
                      className="shrink-0 text-[11px] font-semibold text-gold-hover hover:text-ink cursor-pointer"
                    >
                      View receipt
                    </button>
                  ) : canInviteArbitrator ? (
                    <button
                      type="button"
                      onClick={() => setInviteArbOpen(true)}
                      className="shrink-0 text-[11px] font-semibold text-gold-hover hover:text-ink cursor-pointer"
                    >
                      + Invite
                    </button>
                  ) : null}
                </div>

                {declaration ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">
                        Declaration signed
                      </p>
                      <p className="truncate text-[10.5px] text-ink-muted">
                        Vault unlocked · {formatISTDate(declaration.signed_at)}
                      </p>
                    </div>
                  </div>
                ) : sessionArbAssignment ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-gold/35 bg-gold-soft/45 px-3 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <Scale className="h-3.5 w-3.5 shrink-0 text-gold-hover" />
                      <ArbitratorAssignmentBadge
                        status={sessionArbAssignment.status}
                      />
                    </div>
                    <Link
                      href={`/platform-users/arbitrators/${sessionArbAssignment.arbitrator_user_id}`}
                      className="shrink-0 text-[11px] font-semibold text-gold-hover hover:underline"
                    >
                      Profile
                    </Link>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-border bg-canvas/50 px-3 py-2 text-xs text-ink-muted">
                    Not assigned yet
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Parties */}
          <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Parties ({c.parties.length})
              </h2>
              <Users className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            </div>

            {c.parties.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">
                No parties added yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {c.parties.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-border bg-canvas/50 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate font-semibold text-ink">
                        {p.full_name}
                      </p>
                      <span className="shrink-0">
                        <Badge
                          variant={p.is_primary ? "gold" : "neutral"}
                          size="sm"
                        >
                          {PARTY_ROLE_LABELS[p.party_role]}
                        </Badge>
                      </span>
                    </div>
                    {(p.email || p.phone) && (
                      <div className="mt-1.5 space-y-1 text-[11px] text-ink-muted">
                        {p.email && (
                          <a
                            href={`mailto:${p.email}`}
                            className="flex min-w-0 items-center gap-1.5 transition-colors hover:text-ink"
                          >
                            <Mail className="h-3 w-3 shrink-0" />
                            <span className="truncate">{p.email}</span>
                          </a>
                        )}
                        {p.phone && (
                          <a
                            href={`tel:${p.phone}`}
                            className="flex min-w-0 items-center gap-1.5 tabular-nums transition-colors hover:text-ink"
                          >
                            <Phone className="h-3 w-3 shrink-0" />
                            <span className="truncate">{p.phone}</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Key Details */}
          <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Key details
            </h2>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div className="min-w-0">
                <dt className="text-[10.5px] text-ink-muted">Agreement</dt>
                <dd className="mt-0.5 truncate font-medium tabular-nums text-ink">
                  {formatISTDate(c.agreement_date)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10.5px] text-ink-muted">Default</dt>
                <dd className="mt-0.5 truncate font-medium tabular-nums text-ink">
                  {formatISTDate(c.default_date)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10.5px] text-ink-muted">Registered</dt>
                <dd className="mt-0.5 truncate font-medium tabular-nums text-ink">
                  {formatISTDate(c.registered_at)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10.5px] text-ink-muted">Updated</dt>
                <dd className="mt-0.5 truncate font-medium tabular-nums text-ink">
                  {formatISTDate(c.updated_at)}
                </dd>
              </div>
            </dl>

            {c.description && (
              <div className="mt-4 border-t border-border/80 pt-3">
                <p className="text-[10.5px] font-medium text-ink-muted">
                  Summary
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-ink">
                  {c.description}
                </p>
              </div>
            )}

            {c.review_notes && (
              <div className="mt-3 border-t border-border/80 pt-3">
                <p className="text-[10.5px] font-medium text-ink-muted">
                  Review notes
                </p>
                <p className="mt-1 break-words rounded-lg bg-canvas px-3 py-2 text-xs text-ink-muted">
                  {c.review_notes}
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* In-Place Vault Upload Modal */}
      <VaultUploadModal
        open={uploadOpen}
        caseId={c.id}
        defaultStageNo={uploadStageNo}
        defaultDocType={uploadDocType}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => {
          invalidateVault(c.id);
          invalidateWorkflow(c.id);
          invalidateCases(c.id);
        }}
      />

      {/* 4-Medium Notice Dispatch Drawer */}
<NoticeDispatchDrawer
  open={noticeDrawerOpen}
  caseId={c.id}
  caseNo={c.case_no}
  stageNo={noticeStageNo}
  defaultRecipients={[
    primaryRespondent?.email ?? "",
    primaryRespondent?.phone ?? "",
  ].filter(Boolean)}
  defaultRecipientName={primaryRespondent?.full_name}
  defaultRecipientPhone={primaryRespondent?.phone}
  vaultDocuments={allVaultDocs}
  onClose={() => setNoticeDrawerOpen(false)}
  onDispatched={() => {
    invalidateWorkflow(c.id);
    invalidateCases(c.id);
  }}
/>
      {/* Section 12(1) Declaration Receipt Modal */}
      {declaration && (
        <Modal
          open={declModalOpen}
          onClose={() => setDeclModalOpen(false)}
          title="Section 12(1) Declaration"
          size="lg"
        >
          <NeutralityDeclarationCard
            declaration={declaration}
            showStorageRef={canReadHistory}
          />
        </Modal>
      )}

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
              loadingText="Saving…"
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