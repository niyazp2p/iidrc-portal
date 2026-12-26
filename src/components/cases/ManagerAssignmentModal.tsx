"use client";

import { useEffect, useId, useState } from "react";
import { Check, RotateCcw, Search, UserCheck, X } from "lucide-react";
import {
  AlertBanner,
  Button,
  Input,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { useCaseManagersList } from "@/hooks/useCaseManagers";
import { casesApi } from "@/lib/api/cases";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/cases";
import { getInitials } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { CaseManagerListItem } from "@/types/caseManagers";
import type { AssignmentRole } from "@/types/cases";
import { Modal } from "./Modal";

const ROLE_CARDS: Array<{
  value: AssignmentRole;
  title: string;
  description: string;
}> = [
  {
    value: "PRIMARY",
    title: "Primary Manager",
    description: "Main owner responsible for stage progress & deadlines.",
  },
  {
    value: "CO_MANAGER",
    title: "Co-Manager",
    description: "Supports coordination alongside the primary manager.",
  },
];

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return fullName.trim();
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

export function ManagerAssignmentModal({
  open,
  mode,
  caseId,
  onClose,
  onSuccess,
}: {
  open: boolean;
  mode: "assign" | "reassign";
  caseId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const reasonId = useId();
  const canReadManagers = useAuthStore((s) => s.hasPermission("staff:cm:read"));

  const [manualMode, setManualMode] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [managerId, setManagerId] = useState("");
  const [selectedManager, setSelectedManager] =
    useState<CaseManagerListItem | null>(null);
  const [role, setRole] = useState<AssignmentRole>("PRIMARY");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    if (!open) return;
    setManualMode(!canReadManagers);
    setSearchInput("");
    setDebouncedSearch("");
    setManagerId("");
    setSelectedManager(null);
    setRole("PRIMARY");
    setReason("");
    setFieldErrors({});
    setApiError(null);
    setStatus("idle");
  }, [open, canReadManagers]);

  useEffect(() => {
    if (!open || manualMode || !canReadManagers) return;
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput, open, manualMode, canReadManagers]);

  const {
    data: cmList,
    isLoading: cmLoading,
    isFetching: cmFetching,
    error: cmError,
    refetch: refetchManagers,
  } = useCaseManagersList(
    {
      status: "ACTIVE",
      search: debouncedSearch || undefined,
      limit: 50,
      offset: 0,
    },
    open && canReadManagers && !manualMode
  );

  const managers = cmList?.items ?? [];
  const totalManagers = cmList?.total ?? managers.length;

  async function handleSubmit() {
    const errs: Record<string, string> = {};
    if (!isValidUuid(managerId)) {
      errs.managerId = manualMode
        ? "Please enter a valid Case Manager account ID."
        : "Please select an active Case Manager from the list.";
    }
    if (reason.trim().length < 3) {
      errs.reason = "Provide a brief reason (at least 3 characters).";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setApiError(null);
    setStatus("loading");

    try {
      if (mode === "assign") {
        await casesApi.assignManager(caseId, {
          case_manager_id: managerId.trim(),
          assignment_role: role,
          reason: reason.trim(),
        });
      } else {
        await casesApi.reassignPrimaryManager(caseId, {
          new_case_manager_id: managerId.trim(),
          reason: reason.trim(),
        });
      }
      setStatus("success");
      onSuccess();
      setTimeout(onClose, 260);
    } catch (err) {
      setStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  const submitLabel = selectedManager
    ? mode === "assign"
      ? `Assign ${getShortName(selectedManager.full_name)}`
      : `Reassign to ${getShortName(selectedManager.full_name)}`
    : mode === "assign"
      ? "Assign manager"
      : "Reassign primary";

  return (
    <Modal
      open={open}
      onClose={status === "loading" ? () => {} : onClose}
      title={
        mode === "assign" ? "Assign case manager" : "Reassign primary manager"
      }
      subtitle={
        mode === "assign"
          ? "Pick an active case manager to handle this proceeding."
          : "Replaces the current primary manager and keeps the previous record in history."
      }
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={status === "loading"}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            status={status}
            disabled={!managerId.trim()}
            loadingText="Saving…"
            successText="Updated"
            onClick={() => void handleSubmit()}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not update assignment"
            message={apiError.message}
            requestId={apiError.status >= 500 ? apiError.requestId : null}
          />
        )}

        {/* Selected Manager Card */}
        {selectedManager && !manualMode ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Selected manager</span>
              <button
                type="button"
                disabled={status !== "idle"}
                onClick={() => {
                  setSelectedManager(null);
                  setManagerId("");
                }}
                className="text-xs font-medium text-gold-hover underline decoration-gold/50 underline-offset-4 hover:text-ink disabled:opacity-50 cursor-pointer"
              >
                Change manager
              </button>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-gold/45 bg-gold-soft/45 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111214] text-xs font-semibold text-white">
                {getInitials(selectedManager.full_name)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink">
                    {selectedManager.full_name}
                  </p>
                  {selectedManager.staff_code && (
                    <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                      {selectedManager.staff_code}
                    </span>
                  )}
                </div>
                {(selectedManager.designation || selectedManager.department) && (
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {[selectedManager.designation, selectedManager.department]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <p className="mt-1 text-[11px] font-medium tabular-nums text-ink-muted">
                  Active load:{" "}
                  <span className="text-ink">
                    {selectedManager.total_active} /{" "}
                    {selectedManager.max_active_cases}
                  </span>{" "}
                  ({selectedManager.utilization_pct}%)
                </p>
              </div>

              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-white">
                <UserCheck strokeWidth={2} className="h-3.5 w-3.5" />
              </span>
            </div>

            {(!selectedManager.is_available_for_assignment ||
              selectedManager.utilization_pct >= 100) && (
              <AlertBanner
                variant="warning"
                message={
                  !selectedManager.is_available_for_assignment &&
                  selectedManager.utilization_pct >= 100
                    ? `${selectedManager.full_name} is marked unavailable and is at ${selectedManager.utilization_pct}% capacity.`
                    : !selectedManager.is_available_for_assignment
                      ? `${selectedManager.full_name} is currently marked unavailable for new cases.`
                      : `${selectedManager.full_name} is at ${selectedManager.utilization_pct}% capacity (${selectedManager.total_active}/${selectedManager.max_active_cases}).`
                }
              />
            )}
          </div>
        ) : !manualMode && canReadManagers ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                Select manager <span className="text-gold">*</span>
              </span>
              {!cmLoading && !cmError && (
                <span className="tabular-nums text-[11px] text-ink-muted">
                  {totalManagers} {totalManagers === 1 ? "manager" : "managers"}
                </span>
              )}
            </div>

            <div className="relative">
              <Search
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="text"
                value={searchInput}
                disabled={status !== "idle"}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, staff ID, or department…"
                className="h-10 w-full rounded-xl border border-border bg-canvas pl-9 pr-8.5 text-xs font-medium text-ink placeholder:font-normal placeholder:text-ink-muted/65 outline-none transition focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedSearch("");
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink cursor-pointer"
                >
                  <X strokeWidth={1.75} className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              data-lenis-prevent
              className={cn(
                "max-h-[220px] divide-y divide-border/80 overflow-y-auto rounded-xl border bg-canvas/40 transition-opacity",
                fieldErrors.managerId ? "border-red-300" : "border-border",
                cmFetching && "opacity-75"
              )}
            >
              {cmLoading ? (
                <div className="space-y-2 p-3">
                  <Skeleton className="h-11 w-full rounded-lg" />
                  <Skeleton className="h-11 w-full rounded-lg" />
                </div>
              ) : cmError ? (
                <div className="space-y-2 p-4 text-center text-xs text-ink-muted">
                  <p>Could not load active managers right now.</p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => void refetchManagers()}
                      className="inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-4 hover:text-gold-hover cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualMode(true)}
                      className="font-medium text-ink-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                    >
                      Enter ID manually
                    </button>
                  </div>
                </div>
              ) : managers.length === 0 ? (
                <div className="p-5 text-center text-xs text-ink-muted">
                  {debouncedSearch
                    ? `No active managers match "${debouncedSearch}".`
                    : "No active case managers found."}
                </div>
              ) : (
                managers.map((cm) => {
                  const selected = managerId === cm.user_id;
                  const overloaded = cm.utilization_pct >= 100;
                  const highLoad =
                    cm.utilization_pct >= 80 && cm.utilization_pct < 100;

                  return (
                    <button
                      key={cm.user_id}
                      type="button"
                      disabled={status !== "idle"}
                      onClick={() => {
                        setManagerId(cm.user_id);
                        setSelectedManager(cm);
                        if (fieldErrors.managerId) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            managerId: "",
                          }));
                        }
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer",
                        selected ? "bg-gold-soft/75" : "hover:bg-surface"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            title={
                              cm.is_available_for_assignment
                                ? "Available for new cases"
                                : "Marked unavailable"
                            }
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              cm.is_available_for_assignment
                                ? "bg-emerald-600"
                                : "bg-amber-500"
                            )}
                          />
                          <span className="truncate font-semibold text-ink">
                            {cm.full_name}
                          </span>
                          {cm.staff_code && (
                            <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                              {cm.staff_code}
                            </span>
                          )}
                        </div>
                        {(cm.department || cm.designation) && (
                          <p className="mt-0.5 truncate pl-3.5 text-[11px] text-ink-muted">
                            {[cm.designation, cm.department]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="text-right tabular-nums">
                          <p
                            className={cn(
                              "text-[11px] font-semibold",
                              overloaded
                                ? "text-red-700"
                                : highLoad
                                  ? "text-amber-700"
                                  : "text-ink"
                            )}
                          >
                            {cm.total_active} / {cm.max_active_cases}
                          </p>
                          <p className="text-[10px] text-ink-muted">
                            {cm.utilization_pct}% load
                          </p>
                        </div>

                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-full border transition-colors",
                            selected
                              ? "border-gold bg-gold text-white"
                              : "border-border bg-surface text-transparent"
                          )}
                        >
                          <Check strokeWidth={2.3} className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {fieldErrors.managerId && (
              <p role="alert" className="text-[11px] font-medium text-red-600">
                {fieldErrors.managerId}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {!canReadManagers && (
              <AlertBanner
                variant="info"
                message="Your role cannot browse the Case Manager directory. Paste the manager's account ID below."
              />
            )}
            {canReadManagers && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className="text-xs font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
                >
                  Back to manager directory
                </button>
              </div>
            )}
            <Input
              label="Case Manager account ID"
              required
              placeholder="Paste active Case Manager account ID"
              value={managerId}
              error={fieldErrors.managerId}
              disabled={status !== "idle"}
              className="font-mono text-xs"
              onChange={(e) => {
                setManagerId(e.target.value);
                if (fieldErrors.managerId) {
                  setFieldErrors((prev) => ({ ...prev, managerId: "" }));
                }
              }}
            />
          </div>
        )}

        {/* Tactile Role Cards (Assign Mode Only) */}
        {mode === "assign" && (
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">
              Assignment role
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLE_CARDS.map((card) => {
                const active = role === card.value;
                return (
                  <button
                    key={card.value}
                    type="button"
                    disabled={status !== "idle"}
                    onClick={() => setRole(card.value)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all cursor-pointer disabled:opacity-60",
                      active
                        ? "border-gold bg-gold-soft/55 ring-2 ring-gold/15"
                        : "border-border bg-canvas/50 hover:border-ink/25 hover:bg-surface"
                    )}
                  >
                    <p className="text-xs font-semibold text-ink">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                      {card.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Reason */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor={reasonId} className="font-semibold text-ink">
              Reason <span className="text-gold">*</span>
            </label>
            <span className="tabular-nums text-[10.5px] text-ink-muted">
              {reason.length} / 1000
            </span>
          </div>
          <textarea
            id={reasonId}
            rows={3}
            maxLength={1000}
            value={reason}
            disabled={status !== "idle"}
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldErrors.reason) {
                setFieldErrors((prev) => ({ ...prev, reason: "" }));
              }
            }}
            placeholder="e.g., Balancing active workload across team"
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
          />
          {fieldErrors.reason && (
            <p className="pt-1 text-[11px] font-medium text-red-600">
              {fieldErrors.reason}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}