"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Button,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateVendors } from "@/hooks/useVendors";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vendorsApi } from "@/lib/api/vendors";
import type { VendorUserCreateResponse } from "@/types/vendors";

export interface ProvisionVendorUserModalProps {
  open: boolean;
  vendorId: string;
  vendorCode: string;
  onClose: () => void;
  onCreated?: (res: VendorUserCreateResponse) => void;
}

export function ProvisionVendorUserModal({
  open,
  vendorId,
  vendorCode,
  onClose,
  onCreated,
}: ProvisionVendorUserModalProps) {
  const invalidate = useInvalidateVendors();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [receipt, setReceipt] = useState<VendorUserCreateResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setBtnStatus("idle");
    setApiError(null);
    setReceipt(null);
    setCopied(false);
  }, [open]);

  async function handleSubmit() {
    if (fullName.trim().length < 2) {
      toast.error("Operator full name is required.");
      return;
    }
    if (!email.trim()) {
      toast.error("Operator email is required.");
      return;
    }

    setApiError(null);
    setBtnStatus("loading");
    try {
      const res = await vendorsApi.provisionUser(vendorId, {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        password: password.trim() || null,
      });
      invalidate(vendorId);
      setBtnStatus("success");
      setReceipt(res);
      toast.success(`Operator ${res.staff_code ?? res.email} provisioned.`);
      onCreated?.(res);
    } catch (err) {
      setBtnStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  async function copyPassword(pw: string) {
    try {
      await navigator.clipboard.writeText(pw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={btnStatus === "loading" ? () => {} : onClose}
      title={receipt ? "Vendor Operator Created" : "Add Vendor Portal Operator"}
      subtitle={
        receipt
          ? `Scoped strictly to ${vendorCode} dispatches via COURIER_VENDOR RBAC.`
          : `Create a login for ${vendorCode}. Leave password blank to auto-generate a secure temporary password.`
      }
      footer={
        receipt ? (
          <Button size="sm" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={btnStatus === "loading"}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              status={btnStatus}
              loadingText="Creating…"
              successText="Created"
              onClick={() => void handleSubmit()}
            >
              Create operator
            </Button>
          </>
        )
      }
    >
      {receipt ? (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-border bg-canvas p-4 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Operator ID</span>
              <span className="font-mono font-semibold text-ink">
                {receipt.staff_code ?? "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Name</span>
              <span className="font-medium text-ink">{receipt.full_name}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Email</span>
              <span className="font-medium text-ink">{receipt.email}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-muted">Welcome email</span>
              <span className="font-medium text-ink">
                {receipt.email_queued ? "Queued" : "Not queued"}
              </span>
            </div>
          </div>

          {receipt.debug_temporary_password && (
            <div className="rounded-xl border border-gold/40 bg-gold-soft/50 p-3.5">
              <p className="text-[11px] font-semibold text-ink">
                One-time temporary password (demo mode)
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                <code className="text-xs font-semibold text-ink">
                  {receipt.debug_temporary_password}
                </code>
                <button
                  type="button"
                  onClick={() => void copyPassword(receipt.debug_temporary_password!)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-gold-hover hover:underline cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check strokeWidth={1.7} className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy strokeWidth={1.5} className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-ink-muted">
                The operator will be prompted to change this password on first sign-in.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {apiError && (
            <AlertBanner
              variant="error"
              title="Could not provision operator"
              message={apiError.message}
            />
          )}
          <Input
            label="Full name"
            required
            placeholder="Ravi Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Work email"
            type="email"
            required
            placeholder="dispatch@apexpost.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Phone number (optional)"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            label="Temporary password (optional)"
            type="password"
            placeholder="Leave blank to auto-generate"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      )}
    </Modal>
  );
}