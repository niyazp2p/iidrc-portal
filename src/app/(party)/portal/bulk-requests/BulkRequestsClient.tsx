"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  FolderArchive,
  RefreshCw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  Skeleton,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { caseImportsApi } from "@/lib/api/caseImports";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  BATCH_STATUS_META,
  MAX_IMPORT_SHEET_MB,
  MAX_ZIP_UPLOAD_BYTES,
  MAX_ZIP_UPLOAD_MB,
} from "@/lib/caseImports";
import { formatFileSize, formatISTDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { ImportBatchSummary } from "@/types/caseImports";

export function BulkRequestsClient() {
  const router = useRouter();
  const excelInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const canCreate = hasPermission("imports:request:create");
  const canReadOwn =
    hasPermission("imports:request:read:own") ||
    hasPermission("client:org:read") ||
    canCreate;

  const [requests, setRequests] = useState<ImportBatchSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [listError, setListError] = useState<ApiError | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // Submit modal state
  const [submitOpen, setSubmitOpen] = useState(false);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [folderTitle, setFolderTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [submitStatus, setSubmitStatus] = useState<ButtonStatus>("idle");

  const loadRequests = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "refresh") setIsRefreshing(true);
      else setIsLoading(true);
      setListError(null);
      try {
        const res = await caseImportsApi.listMyRequests({ limit: 50, offset: 0 });
        setRequests(res.items ?? []);
        setTotal(res.total ?? 0);
      } catch (err) {
        setListError(parseApiError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isHydrated || !user) return;
    if (!canReadOwn) {
      setIsLoading(false);
      return;
    }
    void loadRequests("initial");
  }, [isHydrated, user, canReadOwn, loadRequests]);

  if (!isHydrated || !user) return null;

  if (!canReadOwn) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <p className="text-sm font-semibold text-ink">Access restricted</p>
        <p className="mt-1 text-xs text-ink-muted">
          Organisation bulk intake is available only to onboarded claimant accounts.
        </p>
        <Link href="/portal" className="mt-5 inline-block">
          <Button variant="secondary" size="sm">
            Back to portal
          </Button>
        </Link>
      </div>
    );
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    try {
      const blob = await caseImportsApi.downloadTemplate("simple");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "iidrc_case_import_template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded Sheet1 template.");
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function onExcelChange(e: ChangeEvent<HTMLInputElement>) {
    setSubmitError(null);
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
    setExcelFile(picked);
  }

  function onZipChange(e: ChangeEvent<HTMLInputElement>) {
    setSubmitError(null);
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
    setZipFile(picked);
  }

  async function handleSubmitRequest() {
    if (!excelFile) {
      toast.error("Select an Excel/CSV file first.");
      return;
    }
    setSubmitError(null);
    setUploadPct(0);
    setSubmitStatus("loading");
    try {
      const created = await caseImportsApi.createOrgRequest({
        excelFile,
        zipFile,
        folderTitle: folderTitle.trim() || null,
        notes: notes.trim() || null,
        onUploadProgress: setUploadPct,
      });
      setSubmitStatus("success");
      toast.success(created.message);
      setTimeout(() => {
        setSubmitOpen(false);
        setExcelFile(null);
        setZipFile(null);
        setFolderTitle("");
        setNotes("");
        router.push(`/portal/bulk-requests/${created.id}`);
      }, 260);
    } catch (err) {
      setSubmitStatus("idle");
      setUploadPct(0);
      setSubmitError(parseApiError(err));
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/portal"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft strokeWidth={1.5} className="h-3.5 w-3.5" />
            <span>Back to portal</span>
          </Link>
          <h1 className="text-2xl font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
            Bulk case requests
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Submit Sheet1 spreadsheets and document ZIP archives for IIDRC
            verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={isRefreshing}
            onClick={() => void loadRequests("refresh")}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-gold-hover" : ""}`}
            />
            <span>Refresh</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={downloadingTemplate}
            onClick={() => void handleDownloadTemplate()}
          >
            <Download className="h-3.5 w-3.5 text-gold-hover" />
            <span>Sample Excel</span>
          </Button>
          {canCreate && (
            <Button
              size="sm"
              onClick={() => {
                setSubmitError(null);
                setSubmitStatus("idle");
                setUploadPct(0);
                setSubmitOpen(true);
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>New bulk request</span>
            </Button>
          )}
        </div>
      </section>

      {listError && (
        <AlertBanner
          variant="error"
          title={
            listError.code === "ORG_INACTIVE"
              ? "Organisation inactive"
              : "Could not load requests"
          }
          message={listError.message}
          requestId={listError.status >= 500 ? listError.requestId : null}
        />
      )}

      <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex flex-col justify-between gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center">
          <h2 className="text-sm font-semibold text-ink">
            Submitted requests ({total})
          </h2>
          <span className="text-[11px] text-ink-muted">
            Name each PDF as <span className="font-mono text-ink">loanid.pdf</span>{" "}
            (e.g., LN100234.pdf)
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : requests.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <FileSpreadsheet className="mx-auto h-6 w-6 text-ink-muted" />
            <p className="mt-3 text-sm font-medium text-ink">
              No bulk requests submitted yet
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Download the sample Excel template and upload your batch with a
              matching ZIP archive.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas/55 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  <th className="px-5 py-3">Request</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rows</th>
                  <th className="px-4 py-3 text-right">Invalid</th>
                  <th className="px-4 py-3 text-right">Missing PDFs</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-5 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {requests.map((r) => {
                  const meta = BATCH_STATUS_META[r.status] ?? {
                    label: r.status,
                    variant: "neutral" as const,
                  };
                  return (
                    <tr key={r.id} className="hover:bg-canvas/70">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/portal/bulk-requests/${r.id}`}
                          className="block"
                        >
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {r.batch_code}
                          </span>
                          <p className="mt-0.5 text-xs font-medium text-ink">
                            {r.file_name}
                          </p>
                          {r.zip_file_name && (
                            <p className="text-[10px] text-ink-muted">
                              ZIP: {r.zip_file_name}
                            </p>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={meta.variant} size="sm" dot>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {r.total_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-red-700">
                        {r.invalid_rows}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-amber-700">
                        {r.missing_pdf_count ?? 0}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                        {formatISTDate(r.submitted_at ?? r.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/portal/bulk-requests/${r.id}`}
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

      {/* Submit Org Bulk Request Modal */}
      <Modal
        open={submitOpen}
        onClose={submitStatus === "loading" ? () => {} : () => setSubmitOpen(false)}
        title="Submit bulk case request"
        subtitle="Attach your Sheet1 Excel/CSV and an optional documents ZIP archive."
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={submitStatus === "loading"}
              onClick={() => setSubmitOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={submitStatus}
              disabled={!excelFile}
              loadingText="Submitting…"
              successText="Submitted"
              onClick={() => void handleSubmitRequest()}
            >
              Submit request
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {submitError && (
            <AlertBanner
              variant="error"
              title="Submission failed"
              message={submitError.message}
              requestId={submitError.status >= 500 ? submitError.requestId : null}
            />
          )}

          <Input
            label="Requested folder label (optional)"
            placeholder="e.g., Dec 2026 Retail Recovery"
            value={folderTitle}
            onChange={(e) => setFolderTitle(e.target.value)}
          />

          <div className="rounded-2xl border border-dashed border-border bg-canvas/60 p-4 text-center">
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={onExcelChange}
            />
            <FileSpreadsheet className="mx-auto h-5 w-5 text-ink-muted" />
            <p className="mt-1.5 font-medium text-ink">
              {excelFile
                ? `${excelFile.name} (${formatFileSize(excelFile.size)})`
                : "Select Excel/CSV (.xlsx, .csv) *"}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-2.5"
              onClick={() => excelInputRef.current?.click()}
            >
              Choose spreadsheet
            </Button>
          </div>

          <div className="rounded-2xl border border-dashed border-border bg-canvas/60 p-4 text-center">
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              onChange={onZipChange}
            />
            <FolderArchive className="mx-auto h-5 w-5 text-ink-muted" />
            <p className="mt-1.5 font-medium text-ink">
              {zipFile
                ? `${zipFile.name} (${formatFileSize(zipFile.size)})`
                : `Optional documents ZIP (up to ${MAX_ZIP_UPLOAD_MB} MB)`}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              Name PDFs as <span className="font-mono text-ink">loanid.pdf</span>.
              Multi-doc cases also support <span className="font-mono">loanid/DocType.pdf</span>{" "}
              or <span className="font-mono">loanid__DocType.pdf</span>.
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

          <Input
            label="Notes for IIDRC registry (optional)"
            placeholder="Any context on loan documents or co-borrowers"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {submitStatus === "loading" && uploadPct > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] tabular-nums text-ink-muted">
                <span>Uploading…</span>
                <span>{uploadPct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
                <div
                  style={{ width: `${uploadPct}%` }}
                  className="h-full rounded-full bg-gold transition-[width] duration-200"
                />
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}