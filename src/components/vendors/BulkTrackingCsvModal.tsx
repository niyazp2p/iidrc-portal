"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { AlertBanner, Badge, Button, type ButtonStatus } from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateVendorPortal } from "@/hooks/useVendorPortal";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import {
  vendorPortalApi,
  type BulkTrackingUploadResponse,
} from "@/lib/api/vendorPortal";

export interface BulkTrackingCsvModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_CSV =
  "reference_number,status,awb_number,location,remarks,ndr_reason_code\n" +
  "IIDRC-2026-0001,IN_TRANSIT,AWB10002345,New Delhi Hub,Dispatched from hub,\n" +
  "IIDRC-2026-0002,DOOR_LOCKED,AWB10002346,Noida,Attempt 1 locked,DOOR_LOCKED\n";

export function BulkTrackingCsvModal({
  open,
  onClose,
}: BulkTrackingCsvModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const invalidate = useInvalidateVendorPortal();

  const [file, setFile] = useState<File | null>(null);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<BulkTrackingUploadResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setBtnStatus("idle");
    setApiError(null);
    setResult(null);
  }, [open]);

  function downloadSample() {
    const blob = new Blob(["\ufeff" + SAMPLE_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "iidrc_bulk_tracking_template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleUpload() {
    if (!file) {
      toast.error("Select a UTF-8 CSV file first.");
      return;
    }
    setApiError(null);
    setBtnStatus("loading");
    try {
      const res = await vendorPortalApi.uploadBulkTrackingCsv(file);
      invalidate();
      setResult(res);
      setBtnStatus("success");
      toast.success(
        `Updated ${res.updated_count} of ${res.total_rows} dispatch${res.total_rows === 1 ? "" : "es"}.`
      );
    } catch (err) {
      setBtnStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  const busy = btnStatus === "loading";

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Bulk Update Tracking (CSV)"
      subtitle="Upload a UTF-8 CSV keyed by reference_number (ODR Case ID) to update multiple dispatches at once."
      footer={
        result ? (
          <Button size="sm" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" size="sm" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              status={btnStatus}
              disabled={!file}
              loadingText="Processing…"
              successText="Processed"
              onClick={() => void handleUpload()}
            >
              <Upload strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>Upload CSV</span>
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not process CSV"
            message={apiError.message}
          />
        )}

        {result ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-border bg-canvas p-3">
                <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                  Total
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                  {result.total_rows}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-[10px] uppercase tracking-wider text-emerald-700">
                  Updated
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-800">
                  {result.updated_count}
                </p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                <p className="text-[10px] uppercase tracking-wider text-red-700">
                  Failed
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-red-800">
                  {result.failed_count}
                </p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-surface text-xs">
                <table className="w-full text-left">
                  <thead className="sticky top-0 border-b border-border bg-canvas text-[10px] uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Reference</th>
                      <th className="px-3 py-2">Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {result.errors.map((e, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 tabular-nums text-ink-muted">
                          {e.row_number}
                        </td>
                        <td className="px-3 py-2 font-mono text-ink">
                          {e.reference_number ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-red-700">{e.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas/60 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-ink">Required columns</p>
                <p className="truncate font-mono text-[10.5px] text-ink-muted">
                  reference_number, status
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={downloadSample}>
                <Download strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Sample CSV</span>
              </Button>
            </div>

            <div className="rounded-xl border border-dashed border-border bg-canvas/60 p-5 text-center">
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
                className="sr-only"
              />
              {file ? (
                <div className="flex items-center justify-center gap-2 text-xs">
                  <Badge variant="gold" size="sm">
                    CSV
                  </Badge>
                  <span className="font-semibold text-ink">{file.name}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload
                    strokeWidth={1.5}
                    className="mx-auto h-5 w-5 text-ink-muted"
                  />
                  <p className="text-xs font-medium text-ink">
                    Choose a tracking update CSV file
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => inputRef.current?.click()}
                  >
                    Browse CSV
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}