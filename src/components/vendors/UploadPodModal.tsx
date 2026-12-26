"use client";

import { useEffect, useRef, useState } from "react";
import { FileCheck2, MapPin, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  AlertBanner,
  Button,
  Input,
  type ButtonStatus,
} from "@/components/ui";
import { Modal } from "@/components/cases/Modal";
import { useInvalidateVendorPortal } from "@/hooks/useVendorPortal";
import { parseApiError, type ApiError } from "@/lib/api/errors";
import { vendorPortalApi } from "@/lib/api/vendorPortal";
import type { CourierDispatchItem } from "@/types/vendors";

const MAX_POD_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTS = [".pdf", ".jpg", ".jpeg", ".png"];

export interface UploadPodModalProps {
  open: boolean;
  dispatch: CourierDispatchItem | null;
  onClose: () => void;
}

export function UploadPodModal({
  open,
  dispatch,
  onClose,
}: UploadPodModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const invalidate = useInvalidateVendorPortal();

  const [file, setFile] = useState<File | null>(null);
  const [receiverName, setReceiverName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [receiverMobile, setReceiverMobile] = useState("");
  const [gpsLat, setGpsLat] = useState("");
  const [gpsLng, setGpsLng] = useState("");
  const [remarks, setRemarks] = useState("");
  const [locating, setLocating] = useState(false);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!open || !dispatch) return;
    setFile(null);
    setReceiverName(dispatch.recipient_name_snapshot ?? "");
    setRelationship("Self");
    setReceiverMobile(dispatch.recipient_phone_snapshot ?? "");
    setGpsLat("");
    setGpsLng("");
    setRemarks("");
    setBtnStatus("idle");
    setApiError(null);
  }, [open, dispatch]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const candidate = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!candidate) return;
    const lower = candidate.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
      toast.error(`Allowed POD formats: ${ALLOWED_EXTS.join(", ")}`);
      return;
    }
    if (candidate.size === 0 || candidate.size > MAX_POD_BYTES) {
      toast.error("POD file must be between 1 byte and 20 MB.");
      return;
    }
    setFile(candidate);
  }

  function captureGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude.toFixed(6));
        setGpsLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
        toast.success("GPS coordinates captured.");
      },
      () => {
        setLocating(false);
        toast.error("Could not fetch GPS location.");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }

  async function handleSubmit() {
    if (!dispatch) return;
    if (!file) {
      toast.error("Please select a signed POD PDF or image.");
      return;
    }
    if (receiverName.trim().length < 2) {
      toast.error("Receiver name is required for court-admissible POD.");
      return;
    }

    setApiError(null);
    setBtnStatus("loading");

    const parsedLat = gpsLat.trim() ? Number(gpsLat) : null;
    const parsedLng = gpsLng.trim() ? Number(gpsLng) : null;

    try {
      const res = await vendorPortalApi.uploadPod(dispatch.id, {
        file,
        receiver_name: receiverName.trim(),
        relationship: relationship.trim() || null,
        receiver_mobile: receiverMobile.trim() || null,
        gps_lat: parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null,
        gps_lng: parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null,
        remarks: remarks.trim() || null,
      });
      invalidate(dispatch.id);
      setBtnStatus("success");
      toast.success(res.message);
      setTimeout(onClose, 240);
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
      title="Upload Proof of Delivery (POD)"
      subtitle={
        dispatch
          ? `Ref: ${dispatch.reference_number} · File is SHA-256 hashed and vaulted automatically into Stage ${String(dispatch.stage_no).padStart(2, "0")}.`
          : ""
      }
      footer={
        <>
          <Button variant="secondary" size="sm" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            status={btnStatus}
            disabled={!file}
            loadingText="Uploading…"
            successText="Vaulted"
            onClick={() => void handleSubmit()}
          >
            <FileCheck2 strokeWidth={1.6} className="h-3.5 w-3.5" />
            <span>Submit POD &amp; mark delivered</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not upload POD"
            message={apiError.message}
          />
        )}

        {/* File Picker */}
        <div className="rounded-xl border border-dashed border-border bg-canvas/60 p-4 text-center">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            disabled={busy}
            onChange={handleFileChange}
            className="sr-only"
          />
          {file ? (
            <div className="flex items-center justify-between gap-2 text-left text-xs">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{file.name}</p>
                <p className="text-[11px] text-ink-muted">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {!busy && (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-red-600 cursor-pointer"
                >
                  <X strokeWidth={1.5} className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload strokeWidth={1.5} className="h-5 w-5 text-ink-muted" />
              <p className="text-xs font-medium text-ink">
                Select signed POD or geo-tagged door photo
              </p>
              <p className="text-[11px] text-ink-muted">
                PDF, JPG, or PNG · Max 20 MB
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
              >
                Choose file
              </Button>
            </div>
          )}
        </div>

        <Input
          label="Receiver full name"
          required
          placeholder="Name of person who accepted the notice"
          value={receiverName}
          disabled={busy}
          onChange={(e) => setReceiverName(e.target.value)}
        />

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Input
            label="Relationship to borrower"
            placeholder="Self, Spouse, Watchman…"
            value={relationship}
            disabled={busy}
            onChange={(e) => setRelationship(e.target.value)}
          />
          <Input
            label="Receiver mobile (optional)"
            placeholder="+91 98765 43210"
            value={receiverMobile}
            disabled={busy}
            onChange={(e) => setReceiverMobile(e.target.value)}
          />
        </div>

        <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">
              GPS coordinates (recommended)
            </span>
            <button
              type="button"
              disabled={locating || busy}
              onClick={captureGps}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-hover hover:underline disabled:opacity-50 cursor-pointer"
            >
              <MapPin strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>{locating ? "Locating…" : "Capture GPS"}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Latitude"
              value={gpsLat}
              disabled={busy}
              onChange={(e) => setGpsLat(e.target.value)}
            />
            <Input
              label="Longitude"
              value={gpsLng}
              disabled={busy}
              onChange={(e) => setGpsLng(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink">
            Delivery remarks (optional)
          </label>
          <textarea
            rows={2}
            value={remarks}
            disabled={busy}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Handed over against Aadhaar verification"
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
          />
        </div>
      </div>
    </Modal>
  );
}