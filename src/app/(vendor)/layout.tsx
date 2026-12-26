"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PortalShell } from "@/components/layout/PortalShell";

export default function VendorLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={["COURIER_VENDOR"]}>
      <PortalShell homeHref="/vendor" portalLabel="Courier Vendor Portal">
        {children}
      </PortalShell>
    </AuthGuard>
  );
}