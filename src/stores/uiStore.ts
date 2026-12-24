"use client";

import { create } from "zustand";

const SIDEBAR_STORAGE_KEY = "iidrc_sidebar_collapsed";

interface UIState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  commandOpen: boolean;

  hydrateUI: () => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  commandOpen: false,

  hydrateUI: () => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "1") {
      set({ sidebarCollapsed: true });
    }
  },

  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      if (typeof window !== "undefined") {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      }
      return { sidebarCollapsed: next };
    }),

  setSidebarCollapsed: (collapsed) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    }
    set({ sidebarCollapsed: collapsed });
  },

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setCommandOpen: (open) => set({ commandOpen: open }),
}));