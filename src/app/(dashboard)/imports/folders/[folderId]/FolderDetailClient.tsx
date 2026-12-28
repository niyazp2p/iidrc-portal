"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  FileSpreadsheet,
  FolderKanban,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Checkbox, Input, Skeleton } from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { apiClient } from "@/lib/api/client";
import { caseImportsApi } from "@/lib/api/caseImports";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { platformUsersApi } from "@/lib/api/platformUsers";
import { BATCH_STATUS_META } from "@/lib/caseImports";
import { isValidUuid } from "@/lib/cases";
import { formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { BulkCaseFolderDetailResponse } from "@/types/caseImports";
import type { ArbitratorItem } from "@/types/platformUsers";

interface CaseManagerOption {
  user_id: string;
  full_name: string;
  staff_code?: string | null;
}

export function FolderDetailClient({ folderId }: { folderId: string }) {
  const cmSelectId = useId();
  const arbSelectId = useId();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  const canRead = hasAnyPermission(
    "imports:batch:read",
    "imports:folder:read:assigned"
  );
  const canAssignCm = hasPermission("cases:assign:manager");
  const canAssignArb = hasPermission("cases:assign:arbitrator");
  const canAssignAny = canAssignCm || canAssignArb;
  const canBulkNotices = hasPermission("notices:bulk:send");

  const [folder, setFolder] = useState<BulkCaseFolderDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [cmOptions, setCmOptions] = useState<CaseManagerOption[]>([]);
  const [arbOptions, setArbOptions] = useState<ArbitratorItem[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [directoryFailed, setDirectoryFailed] = useState(false);

  const [cmId, setCmId] = useState("");
  const [arbId, setArbId] = useState("");
  const [cascade, setCascade] = useState(true);
  const [reason, setReason] = useState("");
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadFolder = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "refresh") setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const res = await caseImportsApi.getFolder(folderId);
        setFolder(res);
      } catch (err) {
        setError(parseApiError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [folderId]
  );

  useEffect(() => {
    if (!canRead) {
      setIsLoading(false);
      return;
    }
    void loadFolder("initial");
  }, [canRead, loadFolder]);

  async function loadAssigneeOptions() {
    setOptionsLoading(true);
    let anyFailed = false;
    const tasks: Array<Promise<void>> = [];

    if (canAssignCm) {
      tasks.push(
        apiClient
          .get<{ items?: CaseManagerOption[] }>("/admin/case-managers", {
            params: { status: "ACTIVE", limit: 100, offset: 0 },
          })
          .then(({ data }) => setCmOptions(data.items ?? []))
          .catch(() => {
            anyFailed = true;
            setCmOptions([]);
          })
      );
    }

    if (canAssignArb) {
      tasks.push(
        platformUsersApi
          .listArbitrators({
            is_active: true,
            empanelment_status: "ACTIVE",
            limit: 100,
            offset: 0,
          })
          .then((res) => setArbOptions(res.items ?? []))
          .catch(() => {
            anyFailed = true;
            setArbOptions([]);
          })
      );
    }

    await Promise.all(tasks);
    setDirectoryFailed(anyFailed);
    setOptionsLoading(false);
  }

  function openAssignModal() {
    setCmId(folder?.assigned_case_manager?.user_id ?? "");
    setArbId(folder?.assigned_arbitrator?.user_id ?? "");
    setCascade(true);
    setReason("");
    setAssignError(null);
    setDirectoryFailed(false);
    setAssignOpen(true);
    void loadAssigneeOptions();
  }

  async function handleAssignSubmit() {
    const trimmedCm = cmId.trim();
    const trimmedArb = arbId.trim();
    if (!trimmedCm && !trimmedArb) {
      setAssignError("Select a Case Manager and/or Arbitrator.");
      return;
    }
    if (trimmedCm && !isValidUuid(trimmedCm)) {
      setAssignError("Enter a valid Case Manager account ID.");
      return;
    }
    if (trimmedArb && !isValidUuid(trimmedArb)) {
      setAssignError("Enter a valid Arbitrator account ID.");
      return;
    }
    if (reason.trim().length < 3) {
      setAssignError("Provide a reason (at least 3 characters).");
      return;
    }

    setAssignBusy(true);
    setAssignError(null);
    try {
      const res = await caseImportsApi.assignFolder(folderId, {
        assigned_case_manager_id: canAssignCm && trimmedCm ? trimmedCm : null,
        assigned_arbitrator_id: canAssignArb && trimmedArb ? trimmedArb : null,
        cascade_to_existing_cases: cascade,
        reason: reason.trim(),
      });
      toast.success(res.message);
      if (res.cascade_errors.length > 0) {
        toast.warning(`${res.cascade_errors.length} cascade warning(s).`);
      }
      setAssignOpen(false);
      await loadFolder("refresh");
    } catch (err) {
      setAssignError(parseApiError(err).message);
    } finally {
      setAssignBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          You don’t have permission to view bulk case folders.
        </p>
        <Link href="/imports" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to imports
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-44 w-full rounded-2xl border border-border" />
        <Skeleton className="h-72 w-full rounded-2xl border border-border" />
      </div>
    );
  }

  if (error || !folder) {
    return (
      <div className="space-y-4">
        <Link
          href="/imports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
          <span>Back to imports</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Folder unavailable"
          message={error?.message ?? "This bulk case folder could not be found."}
          requestId={error && error.status >= 500 ? error.requestId : null}
        />
      </div>
    );
  }

  const selectedCmOutsideList =
    Boolean(cmId) && !cmOptions.some((c) => c.user_id === cmId);
  const selectedArbOutsideList =
    Boolean(arbId) && !arbOptions.some((a) => a.user_id === arbId);

  const bulkNoticesHref = `/bulk-notices?folderId=${encodeURIComponent(folder.id)}${
    folder.client_org_id
      ? `&orgId=${encodeURIComponent(folder.client_org_id)}`
      : ""
  }`;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            href="/imports"
            className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>Back to bulk imports</span>
          </Link>
          <Link
            href="/cases?view=bulk"
            className="font-medium text-ink-muted hover:text-gold-hover"
          >
            All bulk folders →
          </Link>
        </div>

        {/* Folder Header */}
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink">
                    {folder.folder_code}
                  </span>
                  <Badge variant="gold" size="sm" dot>
                    {folder.status}
                  </Badge>
                  {folder.client_org_code && (
                    <Link href={`/platform-users/orgs/${folder.client_org_id}`}>
                      <Badge variant="neutral" size="sm">
                        <Building2 className="mr-1 h-3 w-3" />
                        {folder.client_org_code}
                      </Badge>
                    </Link>
                  )}
                </div>
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">
                  {folder.name}
                </h1>
                <p className="text-xs text-ink-muted">
                  {[
                    folder.client_org_name,
                    `Created ${formatISTDate(folder.created_at)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {folder.notes && (
                  <p className="pt-1 text-xs text-ink-muted">{folder.notes}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isRefreshing}
                  onClick={() => void loadFolder("refresh")}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-gold-hover" : ""}`}
                  />
                  <span>Refresh</span>
                </Button>
                <Link href={`/cases?folderId=${folder.id}`}>
                  <Button variant="secondary" size="sm">
                    <span>View cases ({folder.case_count})</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                {canBulkNotices && (
                  <Link href={bulkNoticesHref}>
                    <Button variant="secondary" size="sm">
                      <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
                      <span>Bulk Notice PDF</span>
                    </Button>
                  </Link>
                )}
                {canAssignAny && (
                  <Button size="sm" onClick={openAssignModal}>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Assign CM / Arbitrator</span>
                  </Button>
                )}
              </div>
            </div>

            {/* KPI & Assignee Strip */}
            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border/80 pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-canvas/55 p-4 text-xs">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Import batches
                </span>
                <p className="mt-1.5 text-xl font-semibold tabular-nums text-ink">
                  {folder.batch_count}
                </p>
              </div>

              <Link
                href={`/cases?folderId=${folder.id}`}
                className="group rounded-xl border border-border bg-canvas/55 p-4 text-xs transition-colors hover:border-gold/50 hover:bg-surface"
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Created cases
                </span>
                <p className="mt-1.5 text-xl font-semibold tabular-nums text-ink group-hover:text-gold-hover">
                  {folder.case_count}
                </p>
              </Link>

              <div className="rounded-xl border border-border bg-canvas/55 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    Case Manager
                  </span>
                  <FolderKanban className="h-3.5 w-3.5 text-gold-hover" />
                </div>
                {folder.assigned_case_manager ? (
                  <Link
                    href={`/case-managers/${folder.assigned_case_manager.user_id}`}
                    className="mt-1.5 block truncate font-semibold text-ink hover:text-gold-hover"
                  >
                    {folder.assigned_case_manager.full_name}
                  </Link>
                ) : (
                  <p className="mt-1.5 text-ink-muted">Unassigned</p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-canvas/55 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    Arbitrator
                  </span>
                  <ShieldCheck className="h-3.5 w-3.5 text-gold-hover" />
                </div>
                {folder.assigned_arbitrator ? (
                  <Link
                    href={`/platform-users/arbitrators/${folder.assigned_arbitrator.user_id}`}
                    className="mt-1.5 block truncate font-semibold text-ink hover:text-gold-hover"
                  >
                    {folder.assigned_arbitrator.full_name}
                  </Link>
                ) : (
                  <p className="mt-1.5 text-ink-muted">Not invited yet</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Linked Batches */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">
            Linked import batches ({folder.batches.length})
          </h2>
        </div>

        {folder.batches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <FileSpreadsheet className="mx-auto h-6 w-6 text-ink-muted" />
            <p className="mt-2.5 text-xs text-ink-muted">
              No import batches are linked to this folder yet.
            </p>
          </div>
        ) : (
          <div data-lenis-prevent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/70 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Batch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rows</th>
                  <th className="px-4 py-3 text-right">Created</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {folder.batches.map((b) => {
                  const meta = BATCH_STATUS_META[b.status] ?? {
                    label: b.status,
                    variant: "neutral" as const,
                  };
                  return (
                    <tr key={b.id} className="hover:bg-canvas/70">
                      <td className="px-5 py-3.5">
                        <Link href={`/imports/${b.id}`} className="block">
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {b.batch_code}
                          </span>
                          <p className="mt-0.5 text-ink-muted">{b.file_name}</p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={meta.variant} size="sm" dot>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {b.total_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {b.created_cases_count}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/imports/${b.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:border hover:border-border hover:bg-surface hover:text-gold-hover"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Assign CM / Arbitrator Modal */}
      <Modal
        open={assignOpen}
        onClose={assignBusy ? () => {} : () => setAssignOpen(false)}
        title="Assign folder Case Manager / Arbitrator"
        subtitle="Vault access for invited arbitrators remains locked until Section 12(1) is signed."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={assignBusy}
              onClick={() => setAssignOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              loading={assignBusy}
              disabled={optionsLoading}
              onClick={() => void handleAssignSubmit()}
            >
              Save assignment
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          {assignError && <AlertBanner variant="error" message={assignError} />}

          {directoryFailed && (
            <AlertBanner
              variant="info"
              message="Could not load the directory. Enter the account ID manually below."
            />
          )}

          {canAssignCm &&
            (directoryFailed ? (
              <Input
                label="Case Manager account ID"
                placeholder="Paste active CM ID"
                value={cmId}
                onChange={(e) => setCmId(e.target.value)}
                className="font-mono text-xs"
              />
            ) : (
              <div>
                <label
                  htmlFor={cmSelectId}
                  className="mb-1.5 block text-xs font-semibold text-ink"
                >
                  Case Manager
                </label>
                <select
                  id={cmSelectId}
                  value={cmId}
                  disabled={optionsLoading}
                  onChange={(e) => setCmId(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">
                    {optionsLoading ? "Loading…" : "Unchanged / None"}
                  </option>
                  {selectedCmOutsideList && (
                    <option value={cmId}>
                      {folder.assigned_case_manager?.full_name ?? "Current CM"}
                    </option>
                  )}
                  {cmOptions.map((cm) => (
                    <option key={cm.user_id} value={cm.user_id}>
                      {cm.full_name}
                      {cm.staff_code ? ` · ${cm.staff_code}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ))}

          {canAssignArb &&
            (directoryFailed ? (
              <Input
                label="Arbitrator account ID"
                placeholder="Paste empanelled Arbitrator ID"
                value={arbId}
                onChange={(e) => setArbId(e.target.value)}
                className="font-mono text-xs"
              />
            ) : (
              <div>
                <label
                  htmlFor={arbSelectId}
                  className="mb-1.5 block text-xs font-semibold text-ink"
                >
                  Arbitrator
                </label>
                <select
                  id={arbSelectId}
                  value={arbId}
                  disabled={optionsLoading}
                  onChange={(e) => setArbId(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-border bg-canvas px-3 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
                >
                  <option value="">
                    {optionsLoading ? "Loading…" : "Unchanged / None"}
                  </option>
                  {selectedArbOutsideList && (
                    <option value={arbId}>
                      {folder.assigned_arbitrator?.full_name ??
                        "Current Arbitrator"}
                    </option>
                  )}
                  {arbOptions.map((arb) => (
                    <option key={arb.user_id} value={arb.user_id}>
                      {arb.full_name}
                      {arb.staff_code ? ` · ${arb.staff_code}` : ""}
                      {arb.city ? ` (${arb.city})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ))}

          <Checkbox
            checked={cascade}
            onChange={(e) => setCascade(e.target.checked)}
            label="Cascade to existing registered/paused cases in this folder"
          />
          <Input
            label="Reason"
            required
            placeholder="e.g., Portfolio allocation for Q4 batch"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}