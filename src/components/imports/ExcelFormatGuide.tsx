"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const EXCEL_REQUIRED_COLUMNS: Array<{
  name: string;
  required: boolean;
}> = [
  { name: "Name of the Borrower", required: true },
  { name: "Borrower's Email", required: true },
  { name: "Borrower's Number", required: true },
  { name: "Borrower's Address", required: true },
  { name: "Loan ID", required: true },
  { name: "Name of the Co-borrower 1", required: false },
  { name: "Co-borrower's Email1", required: false },
  { name: "Co-borrower's Number 1", required: false },
];

export interface ExcelFormatGuideProps {
  compact?: boolean;
  onDownloadTemplate?: () => void;
  downloadingTemplate?: boolean;
  className?: string;
}

export function ExcelFormatGuide({
  compact = false,
  onDownloadTemplate,
  downloadingTemplate = false,
  className,
}: ExcelFormatGuideProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function copyText(value: string, key: string, message?: string) {
    if (typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedKey(null), 1600);
      if (message) toast.success(message);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  const allHeadersTsv = EXCEL_REQUIRED_COLUMNS.map((c) => c.name).join("\t");

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-canvas/70",
        compact ? "p-3.5" : "p-4 sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2.5">
        <div className="flex items-center gap-2">
          <FileSpreadsheet
            strokeWidth={1.65}
            className="h-4 w-4 shrink-0 text-gold-hover"
          />
          <div>
            <p className="text-xs font-semibold text-ink">
              Excel required format (Sheet1)
            </p>
            <p className="text-[10.5px] text-ink-muted">
              Click any column to copy · <span className="text-red-600">*</span>{" "}
              mandatory
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              void copyText(
                allHeadersTsv,
                "__ALL__",
                "Copied all headers. Paste into cell A1 in Excel."
              )
            }
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[10.5px] font-medium text-ink transition-colors hover:border-gold/55 cursor-pointer"
          >
            {copiedKey === "__ALL__" ? (
              <Check strokeWidth={2} className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy strokeWidth={1.55} className="h-3 w-3 text-gold-hover" />
            )}
            <span>{copiedKey === "__ALL__" ? "Copied all" : "Copy all"}</span>
          </button>

          {onDownloadTemplate && (
            <button
              type="button"
              disabled={downloadingTemplate}
              onClick={onDownloadTemplate}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-gold/40 bg-gold-soft px-2 text-[10.5px] font-semibold text-gold-hover transition-colors hover:bg-gold hover:text-white disabled:opacity-60 cursor-pointer"
            >
              <Download strokeWidth={1.7} className="h-3 w-3" />
              <span>Template</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {EXCEL_REQUIRED_COLUMNS.map((col) => {
          const isCopied = copiedKey === col.name;
          return (
            <button
              key={col.name}
              type="button"
              onClick={() => void copyText(col.name, col.name)}
              title={`Copy "${col.name}"`}
              className="group flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 text-left text-[11px] transition-colors hover:border-gold/55 hover:bg-gold-soft/30 cursor-pointer"
            >
              <span className="min-w-0 truncate font-medium text-ink">
                {col.name}
                {col.required && (
                  <span className="ml-0.5 font-semibold text-red-600">*</span>
                )}
              </span>
              {isCopied ? (
                <Check
                  strokeWidth={2}
                  className="h-3 w-3 shrink-0 text-emerald-600"
                />
              ) : (
                <Copy
                  strokeWidth={1.5}
                  className="h-3 w-3 shrink-0 text-ink-muted/60 transition-colors group-hover:text-gold-hover"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}