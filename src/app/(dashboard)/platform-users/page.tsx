import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { PlatformUsersClient } from "./PlatformUsersClient";

export const instant = false;

export default function PlatformUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-80 w-full rounded-2xl border border-border" />
        </div>
      }
    >
      <PlatformUsersClient />
    </Suspense>
  );
}