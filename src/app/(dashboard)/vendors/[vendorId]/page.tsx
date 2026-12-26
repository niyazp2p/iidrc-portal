import { VendorDetailClient } from "./VendorDetailClient";

export const instant = false;

export default async function VendorDetailPage({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}) {
  const { vendorId } = await params;
  return <VendorDetailClient vendorId={vendorId} />;
}