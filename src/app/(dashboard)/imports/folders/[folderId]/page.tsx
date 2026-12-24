import { FolderDetailClient } from "./FolderDetailClient";

export const instant = false;

export default async function FolderDetailPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = await params;
  return <FolderDetailClient folderId={folderId} />;
}