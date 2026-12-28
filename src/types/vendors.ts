import type { RoleScope, UserStatus } from "./rbac";

export type VendorCategory =
  | "PRIVATE_COURIER"
  | "INDIA_POST_AGGREGATOR"
  | "HYPERLOCAL_RUNNER"
  | "HYBRID_PRINT_POST";

export type VendorConstitution =
  | "PVT_LTD"
  | "LLP"
  | "PARTNERSHIP"
  | "PROPRIETORSHIP";

export type VendorIngestionMode = "REST_API" | "SFTP" | "VENDOR_PORTAL";

export type VendorStatus =
  | "PENDING_REVIEW"
  | "ACTIVE"
  | "SUSPENDED"
  | "REJECTED";

export type VendorDocumentType =
  | "PAN_CARD"
  | "GST_CERT"
  | "CANCELLED_CHEQUE"
  | "COI_DEED"
  | "NDA_DPA"
  | "SAMPLE_POD"
  | "RATE_CARD_SLA"
  | "ISO_SOC_CERT";

export type CourierProviderType = "MANUAL_VENDOR" | "SHIPROCKET";

export type CourierServiceMode = "PRIVATE" | "SPEED_POST" | "RPAD";

export type CourierDispatchStatus =
  | "ASSIGNED"
  | "MANIFESTED"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "REFUSED"
  | "DOOR_LOCKED"
  | "RTO_INITIATED"
  | "RTO_DELIVERED";

export type NoticeChannel = "EMAIL" | "SMS" | "WHATSAPP" | "COURIER";

export type NoticeDeliveryStatus =
  | "QUEUED"
  | "DEMO_DELIVERED"
  | "SENT"
  | "DELIVERED"
  | "OPENED"
  | "FAILED";

export interface VendorAddress {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
}

export interface VendorContact {
  name?: string | null;
  designation?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface VendorPinCoverage {
  metro_tier1_pct?: number | null;
  tier2_tier3_rural_count?: number | null;
  india_post_fallback?: boolean;
}

export interface VendorTatConfig {
  print_to_handover_hours?: number | null;
  local_days?: number | null;
  metro_days?: number | null;
  rest_of_india_days?: number | null;
}

export interface VendorPodCapabilities {
  recipient_signature_and_id?: boolean;
  geo_tagged_photo_on_ndr?: boolean;
  digital_tracking_log_export?: boolean;
  physical_signed_pod_card_return?: boolean;
}

export interface VendorRateCard {
  local_inr?: number | null;
  metro_inr?: number | null;
  national_inr?: number | null;
  print_envelope_franking_inr?: number | null;
  rto_inr?: number | null;
}

export interface VendorBankDetails {
  account_holder_name?: string | null;
  bank_name?: string | null;
  branch?: string | null;
  account_number?: string | null;
  ifsc?: string | null;
}

export interface VendorCreateRequest {
  category: VendorCategory;
  next_audit_date?: string | null;
  legal_entity_name: string;
  brand_name?: string | null;
  constitution: VendorConstitution;
  registered_address?: VendorAddress;
  dispatch_hub_address?: VendorAddress | null;
  account_manager?: VendorContact;
  escalation_contact?: VendorContact;
  dpo_contact?: VendorContact | null;
  pin_coverage?: VendorPinCoverage;
  tat_config?: VendorTatConfig;
  max_delivery_attempts?: number;
  supported_ndr_codes?: string[];
  pod_capabilities?: VendorPodCapabilities;
  ingestion_mode?: VendorIngestionMode;
  supports_case_id_binding?: boolean;
  webhook_events?: string[];
  auto_pod_push_24h?: boolean;
  pan_number?: string | null;
  gstin?: string | null;
  udyam_number?: string | null;
  dpdp_encrypted?: boolean;
  data_retention_days?: number;
  iso_soc_certified?: boolean;
  rate_card?: VendorRateCard;
  billing_cycle?: string;
  bank_details?: VendorBankDetails;
  verified_evidentiary_validity?: boolean;
  verified_case_id_binding?: boolean;
  verified_nda_data_purge?: boolean;
  declaration_accepted?: boolean;
  signatory_name?: string | null;
  signatory_designation?: string | null;
  signed_at?: string | null;
  notes?: string | null;
}

export type VendorUpdateRequest = Partial<VendorCreateRequest>;

export interface VendorStatusUpdateRequest {
  status: VendorStatus;
  reason?: string | null;
}

export interface VendorStatusUpdateResponse {
  id: string;
  vendor_code: string;
  previous_status: VendorStatus;
  status: VendorStatus;
  sessions_revoked: number;
  message: string;
}

export interface VendorDocumentItem {
  id: string;
  vendor_id: string;
  doc_type: VendorDocumentType;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  uploaded_by_id: string | null;
  verified_by_id: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface VendorDocumentDownloadResponse {
  id: string;
  doc_type: VendorDocumentType;
  original_filename: string;
  sha256_hash: string;
  signed_url: string;
  expires_in_seconds: number;
}

export interface VendorUserBrief {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  staff_code: string | null;
  status: UserStatus;
  last_login_at: string | null;
  created_at: string;
}

export interface VendorUserCreateRequest {
  email: string;
  full_name: string;
  phone?: string | null;
  password?: string | null;
}

export interface VendorUserCreateResponse {
  user_id: string;
  vendor_id: string;
  vendor_code: string;
  email: string;
  full_name: string;
  staff_code: string | null;
  scope: RoleScope;
  status: UserStatus;
  roles: string[];
  email_queued: boolean;
  debug_temporary_password?: string | null;
  message: string;
}

export interface VendorListItem {
  id: string;
  vendor_code: string;
  category: VendorCategory;
  status: VendorStatus;
  legal_entity_name: string;
  brand_name: string | null;
  constitution: VendorConstitution;
  ingestion_mode: VendorIngestionMode;
  india_post_fallback: boolean;
  supports_case_id_binding: boolean;
  data_retention_days: number;
  next_audit_date: string | null;
  verified_evidentiary_validity: boolean;
  verified_case_id_binding: boolean;
  verified_nda_data_purge: boolean;
  declaration_accepted: boolean;
  user_count: number;
  active_dispatch_count: number;
  created_at: string;
  updated_at: string;
}

export interface VendorDetailResponse extends VendorListItem {
  compliance_approver_id: string | null;
  registered_address: VendorAddress;
  dispatch_hub_address: VendorAddress | null;
  account_manager: VendorContact;
  escalation_contact: VendorContact;
  dpo_contact: VendorContact | null;
  pin_coverage: VendorPinCoverage;
  tat_config: VendorTatConfig;
  max_delivery_attempts: number;
  supported_ndr_codes: string[];
  pod_capabilities: VendorPodCapabilities;
  webhook_events: string[];
  auto_pod_push_24h: boolean;
  pan_number: string | null;
  gstin: string | null;
  udyam_number: string | null;
  dpdp_encrypted: boolean;
  iso_soc_certified: boolean;
  rate_card: VendorRateCard;
  billing_cycle: string;
  bank_details: VendorBankDetails;
  signatory_name: string | null;
  signatory_designation: string | null;
  signed_at: string | null;
  notes: string | null;
  created_by_id: string | null;
  missing_activation_requirements: string[];
  documents: VendorDocumentItem[];
  users: VendorUserBrief[];
}

export interface VendorListResponse {
  items: VendorListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface VendorListParams {
  search?: string;
  status?: VendorStatus;
  category?: VendorCategory;
  limit?: number;
  offset?: number;
}

export interface TrackingEventItem {
  id: string;
  status: CourierDispatchStatus;
  location: string | null;
  remarks: string | null;
  ndr_reason_code: string | null;
  gps_coords: { lat?: number; lng?: number } | null;
  recorded_by_id: string | null;
  occurred_at: string;
  created_at: string;
}

export interface CourierDispatchSummary {
  id: string;
  vendor_id: string | null;
  vendor_code: string | null;
  vendor_name: string | null;
  provider_type: CourierProviderType;
  service_mode: CourierServiceMode;
  reference_number: string;
  awb_number: string | null;
  status: CourierDispatchStatus;
  attempt_count: number;
  ndr_reason_code: string | null;
  pod_vault_doc_id: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
}

export interface CourierDispatchItem extends CourierDispatchSummary {
  notice_id: string;
  case_id: string;
  stage_no: number;
  loan_id_snapshot: string | null;
  notice_doc_id: string | null;
  has_notice_pdf: boolean;
  recipient_name_snapshot: string;
  recipient_phone_snapshot: string | null;
  recipient_address_snapshot: Record<string, unknown>;
  is_data_purged: boolean;
  pod_metadata: Record<string, unknown> | null;
  purge_due_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourierDispatchDetailResponse extends CourierDispatchItem {
  tracking_events: TrackingEventItem[];
}

export interface CourierDispatchListResponse {
  items: CourierDispatchItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CourierDispatchConfig {
  provider_type: CourierProviderType;
  vendor_id?: string | null;
  service_mode: CourierServiceMode;
  notice_doc_id?: string | null;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  recipient_address?: Record<string, unknown> | null;
}

export interface NoticeCreateRequest {
  stage_no: number;
  template_code: string;
  subject_header: string;
  body_preview: string;
  channels: NoticeChannel[];
  recipients?: string[];
  vault_document_id?: string | null;
  external_post_ref?: string | null;
  courier?: CourierDispatchConfig | null;
}

export interface NoticeDeliveryResponse {
  id: string;
  channel: NoticeChannel;
  recipient_address: string;
  provider_ref: string | null;
  status: NoticeDeliveryStatus;
  error_message: string | null;
  delivered_at: string | null;
}

export interface NoticeResponse {
  id: string;
  case_id: string;
  stage_no: number;
  template_code: string;
  subject_header: string;
  body_preview: string;
  channels: string[];
  vault_document_id?: string | null;
  external_post_ref: string | null;
  created_at: string;
  deliveries: NoticeDeliveryResponse[];
  courier_dispatch?: CourierDispatchSummary | null;
}