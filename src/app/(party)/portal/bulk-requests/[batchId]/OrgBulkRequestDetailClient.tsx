"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  FolderArchive,
  RefreshCw,
  Send,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, Input, Skeleton } from "@/components/ui";
import { caseImportsApi } from "@/lib/api/caseImports";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  BATCH_STATUS_META,
  MAX_IMPORT_SHEET_MB,
  MAX_ZIP_UPLOAD_BYTES,
  MAX_ZIP_UPLOAD_MB,
  PDF_MATCH_STATUS_META,
  ROW_STATUS_META,
} from "@/lib/caseImports";
import { formatFileSize, formatIST } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  ImportBatchSummary,
  ImportMessageResponse,
  ImportRowResponse,
} from "@/types/caseImports";

export function OrgBulkRequestDetailClient({ batchId }: { batchId: string }) {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canResubmit = hasPermission("imports:request:resubmit");
  const canSendComms = hasPermission("client:comms:send");

  const [batch, setBatch] = useState<ImportBatchSummary | null>(null);
  const [rows, setRows] = useState<ImportRowResponse[]>([]);
  const [messages, setMessages] = useState<ImportMessageResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [downloadingReport, setDownloadingReport] = useState(false);

  // Resubmit state
  const [replacementExcel, setReplacementExcel] = useState<File | null>(null);
  const [replacementZip, setReplacementZip] = useState<File | null>(null);
  const [resubmitNotes, setResubmitNotes] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  // Message state
  const [msgBody, setMsgBody] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [b, r, m] = await Promise.all([
        caseImportsApi.getBatch(batchId),
        caseImportsApi.listRows(batchId, { limit: 100, offset: 0 }),
        caseImportsApi.listMessages(batchId),
      ]);
      setBatch(b);
      setRows(r.items ?? []);
      setMessages((m.items ?? []).filter((msg) => !msg.is_internal));
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function onExcelPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;
    const lower = picked.name.toLowerCase();
    if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
      toast.error("Only .xlsx and .csv files are supported.");
      return;
    }
    if (picked.size > MAX_IMPORT_SHEET_MB * 1024 * 1024) {
      toast.error(`Spreadsheet exceeds ${MAX_IMPORT_SHEET_MB} MB.`);
      return;
    }
    setReplacementExcel(picked);
  }

  function onZipPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith(".zip")) {
      toast.error("Only .zip archives are accepted.");
      return;
    }
    if (picked.size > MAX_ZIP_UPLOAD_BYTES) {
      toast.error(`ZIP exceeds ${MAX_ZIP_UPLOAD_MB} MB.`);
      return;
    }
    setReplacementZip(picked);
  }

  async function handleDownloadReport() {
    if (!batch) return;
    setDownloadingReport(true);
    try {
      const blob = await caseImportsApi.downloadValidationReport(batchId, "csv");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${batch.batch_code}_validation_report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded validation report.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingReport(false);
    }
  }

  async function handleResubmit() {
    if (!replacementExcel && !replacementZip) {
      toast.error("Attach a replacement Excel/CSV and/or ZIP file.");
      return;
    }
    setResubmitting(true);
    try {
      const res = await caseImportsApi.resubmitRequest(batchId, {
        excelFile: replacementExcel,
        zipFile: replacementZip,
        notes: resubmitNotes.trim() || null,
      });
      toast.success(res.message);
      setReplacementExcel(null);
      setReplacementZip(null);
      setResubmitNotes("");
      await loadAll();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setResubmitting(false);
    }
  }

  async function handleSendMessage() {
    if (!msgBody.trim()) return;
    setSendingMsg(true);
    try {
      const created = await caseImportsApi.createMessage(batchId, {
        body: msgBody.trim(),
        is_internal: false,
      });
      setMessages((prev) => [...prev, created]);
      setMsgBody("");
      toast.success("Message sent.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setSendingMsg(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-40 w-full rounded-2xl border border-border" />
        <Skeleton className="h-64 w-full rounded-2xl border border-border" />
      </div>
    );
  }

  if (error || !batch) {
    return (
      <div className="space-y-4">
        <Link
          href="/portal/bulk-requests"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to bulk requests</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Request unavailable"
          message={error?.message ?? "This bulk request could not be found."}
          requestId={error && error.status >= 500 ? error.requestId : null}
        />
      </div>
    );
  }

  const meta = BATCH_STATUS_META[batch.status] ?? {
    label: batch.status,
    variant: "neutral" as const,
  };
  const canResubmitNow =
    canResubmit &&
    (batch.status === "CHANGES_REQUESTED" || batch.status === "HAS_ERRORS");

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          href="/portal/bulk-requests"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to bulk requests</span>
        </Link>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-ink">
                  {batch.batch_code}
                </span>
                <Badge variant={meta.variant} size="sm" dot>
                  {meta.label}
                </Badge>
                {batch.zip_status && (
                  <Badge variant="neutral" size="sm">
                    ZIP: {batch.zip_status}
                  </Badge>
                )}
              </div>
              <h1 className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-ink sm:text-[24px]">
                {batch.file_name}
              </h1>
              <p className="mt-0.5 text-xs text-ink-muted">
                {[
                  batch.zip_file_name ? `Archive: ${batch.zip_file_name}` : null,
                  batch.assigned_case_manager_name
                    ? `Assigned reviewer: ${batch.assigned_case_manager_name}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {batch.total_rows > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={downloadingReport}
                  onClick={() => void handleDownloadReport()}
                >
                  <Download className="h-3.5 w-3.5 text-gold-hover" />
                  <span>Report (CSV)</span>
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadAll()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </Button>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-canvas/50 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Rows
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums text-ink">
                {batch.total_rows}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Valid
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums text-emerald-700">
                {batch.valid_rows}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Invalid
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums text-red-700">
                {batch.invalid_rows}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Missing PDFs
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums text-amber-700">
                {batch.missing_pdf_count ?? 0}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Orphan PDFs
              </dt>
              <dd className="mt-1 text-xl font-medium tabular-nums text-ink-muted">
                {batch.orphan_pdf_count ?? 0}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {batch.rejection_reason && (
        <AlertBanner
          variant="error"
          title="Request rejected"
          message={batch.rejection_reason}
        />
      )}

      {/* Resubmit Card */}
      {canResubmitNow && (
        <section className="space-y-4 rounded-2xl border border-gold/40 bg-surface p-5 shadow-soft sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Resubmit corrected Excel and/or ZIP
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Attach replacement files to resolve validation errors or missing
              PDFs. Name PDFs as <span className="font-mono text-ink">loanid.pdf</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-dashed border-border bg-canvas/60 p-4 text-center text-xs">
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.csv"
                className="sr-only"
                onChange={onExcelPick}
              />
              <FileSpreadsheet className="mx-auto h-5 w-5 text-ink-muted" />
              <p className="mt-1.5 font-medium text-ink">
                {replacementExcel
                  ? `${replacementExcel.name} (${formatFileSize(replacementExcel.size)})`
                  : "Optional replacement Excel/CSV"}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-2.5"
                onClick={() => excelInputRef.current?.click()}
              >
                Choose sheet
              </Button>
            </div>

            <div className="rounded-xl border border-dashed border-border bg-canvas/60 p-4 text-center text-xs">
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip"
                className="sr-only"
                onChange={onZipPick}
              />
              <FolderArchive className="mx-auto h-5 w-5 text-ink-muted" />
              <p className="mt-1.5 font-medium text-ink">
                {replacementZip
                  ? `${replacementZip.name} (${formatFileSize(replacementZip.size)})`
                  : `Optional replacement ZIP (up to ${MAX_ZIP_UPLOAD_MB} MB)`}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-2.5"
                onClick={() => zipInputRef.current?.click()}
              >
                Choose .zip
              </Button>
            </div>
          </div>

          <Input
            label="Resubmission notes (optional)"
            placeholder="Describe what was corrected"
            value={resubmitNotes}
            onChange={(e) => setResubmitNotes(e.target.value)}
          />

          <Button
            size="sm"
            loading={resubmitting}
            disabled={!replacementExcel && !replacementZip}
            onClick={() => void handleResubmit()}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Resubmit for verification</span>
          </Button>
        </section>
      )}

      {/* Discrepancy & Rows Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">
            Row &amp; PDF verification ({rows.length})
          </h2>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-ink-muted">
            No staged rows available yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Row</th>
                  <th className="px-4 py-3">Loan ID &amp; Borrower</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">PDF Match</th>
                  <th className="px-5 py-3">Issues &amp; Warnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {rows.map((r) => {
                  const rMeta = ROW_STATUS_META[r.validation_status] ?? {
                    label: r.validation_status,
                    variant: "neutral" as const,
                  };
                  const pKey = r.pdf_match_status ?? "PENDING";
                  const pMeta = PDF_MATCH_STATUS_META[pKey] ?? {
                    label: pKey,
                    variant: "neutral" as const,
                  };
                  const warnings = r.verification_warnings ?? [];
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-mono text-[11px] text-ink-muted">
                        #{r.row_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] font-semibold text-ink">
                          {String(
                            r.normalized_data?.loan_id ?? r.raw_data?.loan_id ?? "—"
                          )}
                        </p>
                        <p className="text-ink-muted">
                          {String(
                            r.normalized_data?.respondent_name ??
                              r.raw_data?.respondent_name ??
                              "—"
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={rMeta.variant} size="sm" dot>
                          {rMeta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={pMeta.variant} size="sm">
                          {pMeta.label}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-[11px]">
                        {r.errors.length === 0 && warnings.length === 0 ? (
                          <span className="text-ink-muted/60">—</span>
                        ) : (
                          <div className="space-y-0.5">
                            {r.errors.map((e, i) => (
                              <p key={`e-${i}`} className="text-red-700">
                                {e.field}: {e.message}
                              </p>
                            ))}
                            {warnings.map((w, i) => (
                              <p key={`w-${i}`} className="text-amber-700">
                                {w.field}: {w.message}
                              </p>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Communication Thread (Org-visible messages only) */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6">
        <h2 className="text-sm font-semibold text-ink">Registry thread</h2>
        {messages.length === 0 ? (
          <p className="text-xs text-ink-muted">No messages yet.</p>
        ) : (
          <div className="space-y-2.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-border bg-canvas/45 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {m.sender_name ?? "IIDRC Registry"}
                  </span>
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {m.created_at_ist || formatIST(m.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-ink">{m.body}</p>
              </div>
            ))}
          </div>
        )}

        {canSendComms && (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
              placeholder="Send a message to IIDRC registry…"
              className="h-10 flex-1 rounded-xl border border-border bg-canvas px-3.5 text-xs text-ink outline-none focus:border-gold focus:bg-surface"
            />
            <Button
              size="sm"
              loading={sendingMsg}
              disabled={!msgBody.trim()}
              onClick={() => void handleSendMessage()}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}