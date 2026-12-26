"use client";

import { create } from "zustand";
import { STORAGE_KEYS } from "@/lib/constants";
import type { PermissionCode, RoleCode, UserProfile } from "@/types/rbac";

const ROLE_PRIORITY: RoleCode[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "CASE_MANAGER",
  "ARBITRATOR",
  "CLAIMANT",
  "RESPONDENT",
  "COURIER_VENDOR",
];

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
  isHydrated: boolean;

  hydrate: () => void;
  syncFromStorage: () => void;
  setTokens: (accessToken: string, refreshToken?: string | null) => void;
  setUser: (user: UserProfile | null) => void;
  clearSession: () => void;

  getPrimaryRole: () => RoleCode | null;
  getDefaultRoute: () => string;
  hasRole: (...roles: RoleCode[]) => boolean;
  hasPermission: (permission: PermissionCode) => boolean;
  hasAnyPermission: (...permissions: PermissionCode[]) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  isHydrated: false,

  hydrate: () => {
    if (typeof window === "undefined") return;
    const accessToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    set({ accessToken, refreshToken, isHydrated: true });
  },

  syncFromStorage: () => {
    if (typeof window === "undefined") return;
    const accessToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (!accessToken) {
      set({ accessToken: null, refreshToken: null, user: null });
      return;
    }
    set({ accessToken, refreshToken });
  },

  setTokens: (accessToken, refreshToken) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
      if (refreshToken !== undefined) {
        if (refreshToken) {
          localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
        } else {
          localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
        }
      }
    }
    set((state) => ({
      accessToken,
      refreshToken:
        refreshToken !== undefined ? refreshToken : state.refreshToken,
    }));
  },

  setUser: (user) => set({ user }),

  clearSession: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    }
    set({ accessToken: null, refreshToken: null, user: null });
  },

  getPrimaryRole: () => {
    const user = get().user;
    if (!user) return null;
    if (user.primary_role) return user.primary_role;
    return ROLE_PRIORITY.find((r) => user.roles.includes(r)) ?? null;
  },

  getDefaultRoute: () => {
    const role = get().getPrimaryRole();
    if (role === "ARBITRATOR") return "/panel";
    if (role === "CLAIMANT" || role === "RESPONDENT") return "/portal";
    if (role === "COURIER_VENDOR") return "/vendor";
    return "/dashboard";
  },

  hasRole: (...roles) => {
    const user = get().user;
    if (!user) return false;
    return roles.some((r) => user.roles.includes(r));
  },

  hasPermission: (permission) => {
    const user = get().user;
    if (!user) return false;
    if (user.roles.includes("SUPER_ADMIN")) return true;
    return (
      user.effective_permissions.includes(permission) ||
      user.permissions.includes(permission) ||
      user.delegated_permissions.includes(permission)
    );
  },

  hasAnyPermission: (...permissions) =>
    permissions.some((p) => get().hasPermission(p)),
}));