"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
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
import { DISPATCH_STATUS_META, STANDARD_NDR_CODES } from "@/lib/vendors";
import type { CourierDispatchItem, CourierDispatchStatus } from "@/types/vendors";

const STATUS_OPTIONS: CourierDispatchStatus[] = [
  "MANIFESTED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "REFUSED",
  "DOOR_LOCKED",
  "RTO_INITIATED",
  "RTO_DELIVERED",
];

const NDR_STATUSES: CourierDispatchStatus[] = [
  "REFUSED",
  "DOOR_LOCKED",
  "RTO_INITIATED",
  "RTO_DELIVERED",
];

export interface UpdateTrackingModalProps {
  open: boolean;
  dispatch: CourierDispatchItem | null;
  onClose: () => void;
}

export function UpdateTrackingModal({
  open,
  dispatch,
  onClose,
}: UpdateTrackingModalProps) {
  const invalidate = useInvalidateVendorPortal();

  const [status, setStatus] = useState<CourierDispatchStatus>("MANIFESTED");
  const [awbNumber, setAwbNumber] = useState("");
  const [location, setLocation] = useState("");
  const [ndrCode, setNdrCode] = useState("");
  const [attemptCount, setAttemptCount] = useState("");
  const [gpsLat, setGpsLat] = useState("");
  const [gpsLng, setGpsLng] = useState("");
  const [remarks, setRemarks] = useState("");
  const [locating, setLocating] = useState(false);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [apiError, setApiError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!open || !dispatch) return;
    setStatus(
      dispatch.status === "ASSIGNED" ? "MANIFESTED" : dispatch.status
    );
    setAwbNumber(dispatch.awb_number ?? "");
    setLocation("");
    setNdrCode(dispatch.ndr_reason_code ?? "");
    setAttemptCount(String(dispatch.attempt_count ?? 0));
    setGpsLat("");
    setGpsLng("");
    setRemarks("");
    setBtnStatus("idle");
    setApiError(null);
  }, [open, dispatch]);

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
        toast.error("Could not fetch GPS location. Check browser permissions.");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }

  async function handleSubmit() {
    if (!dispatch) return;
    setApiError(null);
    setBtnStatus("loading");

    const parsedAttempts = attemptCount.trim() ? Number(attemptCount) : null;
    const parsedLat = gpsLat.trim() ? Number(gpsLat) : null;
    const parsedLng = gpsLng.trim() ? Number(gpsLng) : null;

    try {
      await vendorPortalApi.updateTracking(dispatch.id, {
        status,
        awb_number: awbNumber.trim() || null,
        location: location.trim() || null,
        ndr_reason_code: ndrCode.trim() || null,
        attempt_count:
          parsedAttempts !== null && Number.isFinite(parsedAttempts)
            ? parsedAttempts
            : null,
        gps_lat: parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null,
        gps_lng: parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null,
        remarks: remarks.trim() || null,
      });
      invalidate(dispatch.id);
      setBtnStatus("success");
      toast.success(
        `${dispatch.reference_number} updated to ${DISPATCH_STATUS_META[status]?.label ?? status}.`
      );
      setTimeout(onClose, 220);
    } catch (err) {
      setBtnStatus("idle");
      setApiError(parseApiError(err));
    }
  }

  const showNdr = NDR_STATUSES.includes(status);
  const busy = btnStatus === "loading";

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Update Tracking Status"
      subtitle={
        dispatch
          ? `Ref: ${dispatch.reference_number} · Key milestones automatically notify the borrower.`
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
            loadingText="Updating…"
            successText="Updated"
            onClick={() => void handleSubmit()}
          >
            Save update
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {apiError && (
          <AlertBanner
            variant="error"
            title="Could not update tracking"
            message={apiError.message}
          />
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Milestone status *
            </label>
            <select
              value={status}
              disabled={busy}
              onChange={(e) => setStatus(e.target.value as CourierDispatchStatus)}
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {DISPATCH_STATUS_META[st]?.label ?? st}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="AWB / Consignment number"
            placeholder="e.g. AWB123456789"
            value={awbNumber}
            disabled={busy}
            onChange={(e) => setAwbNumber(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Input
            label="Hub / City location"
            placeholder="e.g. New Delhi Hub"
            value={location}
            disabled={busy}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Input
            label="Delivery attempt count"
            type="number"
            min={0}
            max={10}
            value={attemptCount}
            disabled={busy}
            onChange={(e) => setAttemptCount(e.target.value)}
          />
        </div>

        {showNdr && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              NDR reason code
            </label>
            <select
              value={ndrCode}
              disabled={busy}
              onChange={(e) => setNdrCode(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
            >
              <option value="">Select reason…</option>
              {STANDARD_NDR_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label} ({c.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">
              GPS coordinates (optional)
            </span>
            <button
              type="button"
              disabled={locating || busy}
              onClick={captureGps}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-hover hover:underline disabled:opacity-50 cursor-pointer"
            >
              <MapPin strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>{locating ? "Locating…" : "Use current location"}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Latitude"
              placeholder="28.613939"
              value={gpsLat}
              disabled={busy}
              onChange={(e) => setGpsLat(e.target.value)}
            />
            <Input
              label="Longitude"
              placeholder="77.209021"
              value={gpsLng}
              disabled={busy}
              onChange={(e) => setGpsLng(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink">
            Remarks
          </label>
          <textarea
            rows={2}
            value={remarks}
            disabled={busy}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Optional delivery or non-delivery notes…"
            className="w-full resize-none rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-gold focus:bg-surface"
          />
        </div>
      </div>
    </Modal>
  );
}