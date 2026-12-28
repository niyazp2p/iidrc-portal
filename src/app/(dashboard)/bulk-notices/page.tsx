import { Suspense } from "react";
import { WorkspaceSkeleton } from "@/components/ui";
import { BulkNoticesHubClient } from "./BulkNoticesHubClient";

export const instant = false;

export default function BulkNoticesPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <BulkNoticesHubClient />
    </Suspense>
  );
}