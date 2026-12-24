"use client";

import { useEffect, useState } from "react";
import { Check, Search } from "lucide-react";
import { AlertBanner, Button, Input, Skeleton, type ButtonStatus } from "@/components/ui";
import { useCaseManagersList } from "@/hooks/useCaseManagers";
import { casesApi } from "@/lib/api/cases";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/cases";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { CaseManagerListItem } from "@/types/caseManagers";
import type { AssignmentRole } from "@/types/cases";
import { Modal } from "./Modal";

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

  async function handleSubmit() {
    const errs: Record<string, string> = {};
    if (!isValidUuid(managerId)) {
      errs.managerId = manualMode
        ? "Enter a valid Case Manager user UUID."
        : "Select an active Case Manager from the list.";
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
          : "Replaces the current primary manager and preserves the previous record in history."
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
            loadingText="Saving..."
            successText="Updated"
            onClick={() => void handleSubmit()}
          >
            {mode === "assign" ? "Assign manager" : "Reassign primary"}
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

        {/* Picker or Manual UUID fallback */}
        {!manualMode && canReadManagers ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">
                Select manager <span className="text-gold">*</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setManualMode(true);
                  setFieldErrors((prev) => ({ ...prev, managerId: "" }));
                }}
                className="text-[11px] font-medium text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink cursor-pointer"
              >
                Enter UUID manually
              </button>
            </div>

            <div className="relative">
              <Search
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={searchInput}
                disabled={status !== "idle"}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, staff ID, or department"
                className="h-10 w-full rounded-xl border border-border bg-canvas pl-8.5 pr-3 text-xs text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-gold focus:bg-surface"
              />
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
                <div className="p-4 text-center text-xs text-ink-muted">
                  Could not load active managers. Switch to manual UUID entry.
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
                        selected
                          ? "bg-gold-soft/75"
                          : "hover:bg-surface"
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
                          <span className="truncate font-medium text-ink">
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
                              "text-[11px] font-medium",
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
                          <Check strokeWidth={2.2} className="h-2.5 w-2.5" />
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

            {selectedManager &&
              (!selectedManager.is_available_for_assignment ||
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
        ) : (
          <div className="space-y-1.5">
            {canReadManagers && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className="text-[11px] font-medium text-gold-hover underline decoration-gold/60 underline-offset-4 cursor-pointer"
                >
                  Browse active managers
                </button>
              </div>
            )}
            <Input
              label="Case Manager user ID"
              required
              placeholder="Paste active Case Manager UUID"
              value={managerId}
              error={fieldErrors.managerId}
              disabled={status !== "idle"}
              hint="Use the manager's account UUID (users.id)."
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

        {mode === "assign" && (
          <div>
            <label
              htmlFor="assign-role"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Assignment role
            </label>
            <select
              id="assign-role"
              value={role}
              disabled={status !== "idle"}
              onChange={(e) => setRole(e.target.value as AssignmentRole)}
              className="h-11 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
            >
              <option value="PRIMARY">Primary Manager</option>
              <option value="CO_MANAGER">Co-Manager</option>
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="assign-reason"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Reason <span className="text-gold">*</span>
          </label>
          <textarea
            id="assign-reason"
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
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/55 outline-none focus:border-gold focus:bg-surface focus:ring-3 focus:ring-gold/15"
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