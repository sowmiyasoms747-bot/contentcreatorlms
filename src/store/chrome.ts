import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Crumb {
  label: string;
  to?: string;
}

interface ChromeState {
  crumbs: Crumb[];
  setCrumbs: (c: Crumb[]) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
}

export const useChrome = create<ChromeState>()(
  persist(
    (set) => ({
      crumbs: [],
      setCrumbs: (crumbs) => set({ crumbs }),
      collapsed: false,
      setCollapsed: (collapsed) => set({ collapsed }),
      mobileNavOpen: false,
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
    }),
    { name: 'als-cc-chrome', partialize: (s) => ({ collapsed: s.collapsed }) },
  ),
);

/** Pages declare their breadcrumb trail. Every crumb except the last is a link back. */
export function useCrumbs(crumbs: Crumb[]) {
  const set = useChrome((s) => s.setCrumbs);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[]);
    document.title = `${crumbs[crumbs.length - 1]?.label ?? 'ALS'} · ALS Content Creator`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, set]);
}
