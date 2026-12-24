import { ClientOrgDetailClient } from "./ClientOrgDetailClient";

export const instant = false;

export default async function ClientOrgDetailPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <ClientOrgDetailClient orgId={orgId} />;
}