import { BatchDetailClient } from "./BatchDetailClient";

export const instant = false;

export default async function BatchDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  return <BatchDetailClient batchId={batchId} />;
}