import type { BadgeVariant } from "@/components/ui";
import type {
  CourierDispatchStatus,
  CourierServiceMode,
  VendorCategory,
  VendorConstitution,
  VendorDocumentType,
  VendorIngestionMode,
  VendorStatus,
} from "@/types/vendors";

export const VENDOR_STATUS_META: Record<
  VendorStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING_REVIEW: { label: "Pending review", variant: "info" },
  ACTIVE: { label: "Active", variant: "success" },
  SUSPENDED: { label: "Suspended", variant: "danger" },
  REJECTED: { label: "Rejected", variant: "neutral" },
};

export const VENDOR_CATEGORY_LABELS: Record<VendorCategory, string> = {
  PRIVATE_COURIER: "Private Document Courier",
  INDIA_POST_AGGREGATOR: "India Post / Speed Post Aggregator",
  HYPERLOCAL_RUNNER: "Hyperlocal Process Server",
  HYBRID_PRINT_POST: "Hybrid Print & Post",
};

export const VENDOR_CATEGORY_OPTIONS: Array<{
  value: VendorCategory;
  label: string;
}> = [
  { value: "PRIVATE_COURIER", label: "Private Document Courier" },
  { value: "INDIA_POST_AGGREGATOR", label: "India Post / Speed Post Aggregator" },
  { value: "HYPERLOCAL_RUNNER", label: "Hyperlocal Process Server / Field Runner" },
  { value: "HYBRID_PRINT_POST", label: "Hybrid Print-and-Post Vendor" },
];

export const VENDOR_CONSTITUTION_OPTIONS: Array<{
  value: VendorConstitution;
  label: string;
}> = [
  { value: "PVT_LTD", label: "Private Limited (Pvt. Ltd.)" },
  { value: "LLP", label: "Limited Liability Partnership (LLP)" },
  { value: "PARTNERSHIP", label: "Partnership Firm" },
  { value: "PROPRIETORSHIP", label: "Proprietorship" },
];

export const VENDOR_INGESTION_OPTIONS: Array<{
  value: VendorIngestionMode;
  label: string;
}> = [
  { value: "VENDOR_PORTAL", label: "Vendor Portal (Manual / CSV)" },
  { value: "REST_API", label: "REST API / Webhooks" },
  { value: "SFTP", label: "SFTP / Encrypted CSV Upload" },
];

export const VENDOR_DOC_TYPE_LABELS: Record<VendorDocumentType, string> = {
  PAN_CARD: "PAN Card",
  GST_CERT: "GST Registration Certificate",
  CANCELLED_CHEQUE: "Cancelled Cheque / Bank Mandate",
  COI_DEED: "Certificate of Incorporation / Partnership Deed",
  NDA_DPA: "Signed NDA & Data Processing Addendum (DPA)",
  SAMPLE_POD: "Sample Court-Admissible POD & Tracking Log",
  RATE_CARD_SLA: "Rate Card & SLA Agreement",
  ISO_SOC_CERT: "ISO 27001 / SOC 2 Certificate",
};

export const MANDATORY_VENDOR_DOC_TYPES: VendorDocumentType[] = [
  "PAN_CARD",
  "GST_CERT",
  "CANCELLED_CHEQUE",
  "COI_DEED",
  "NDA_DPA",
  "SAMPLE_POD",
  "RATE_CARD_SLA",
];

export const STANDARD_NDR_CODES = [
  { code: "REFUSED", label: "Refused" },
  { code: "DOOR_LOCKED", label: "Door Locked" },
  { code: "SHIFTED", label: "Shifted" },
  { code: "INCOMPLETE_ADDRESS", label: "Incomplete Address" },
  { code: "DECEASED", label: "Deceased" },
] as const;

export const STANDARD_WEBHOOK_EVENTS = [
  "MANIFESTED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "REFUSED",
  "RTO_INITIATED",
  "RTO_DELIVERED",
] as const;

export const COURIER_SERVICE_MODE_OPTIONS: Array<{
  value: CourierServiceMode;
  label: string;
  hint: string;
}> = [
  { value: "PRIVATE", label: "Private Courier", hint: "Standard tracked courier service" },
  { value: "SPEED_POST", label: "India Post Speed Post", hint: "Statutory speed post dispatch" },
  { value: "RPAD", label: "India Post RPAD", hint: "Registered Post Acknowledgment Due" },
];

export const DISPATCH_STATUS_META: Record<
  CourierDispatchStatus,
  { label: string; variant: BadgeVariant }
> = {
  ASSIGNED: { label: "Assigned", variant: "neutral" },
  MANIFESTED: { label: "Manifested", variant: "info" },
  IN_TRANSIT: { label: "In transit", variant: "info" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", variant: "gold" },
  DELIVERED: { label: "Delivered", variant: "success" },
  REFUSED: { label: "Refused", variant: "danger" },
  DOOR_LOCKED: { label: "Door locked", variant: "warning" },
  RTO_INITIATED: { label: "RTO initiated", variant: "warning" },
  RTO_DELIVERED: { label: "RTO delivered", variant: "danger" },
};