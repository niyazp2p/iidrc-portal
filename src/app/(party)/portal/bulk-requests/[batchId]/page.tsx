import { OrgBulkRequestDetailClient } from "./OrgBulkRequestDetailClient";

export const instant = false;

export default async function OrgBulkRequestDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  return <OrgBulkRequestDetailClient batchId={batchId} />;
}