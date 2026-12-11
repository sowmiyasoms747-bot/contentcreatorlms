import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PublicCreator } from '@/types';

interface SessionState {
  creator: PublicCreator | null;
  remember: boolean;
  /** Set during first-time password flow, before a full session exists. */
  pendingFirstLogin: PublicCreator | null;
  signIn: (creator: PublicCreator, remember: boolean) => void;
  setCreator: (creator: PublicCreator) => void;
  setPending: (creator: PublicCreator | null) => void;
  signOut: () => void;
}

const TAB_MARKER = 'als-cc-tab-alive';

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      creator: null,
      remember: false,
      pendingFirstLogin: null,
      signIn: (creator, remember) => {
        sessionStorage.setItem(TAB_MARKER, '1');
        set({ creator, remember, pendingFirstLogin: null });
      },
      setCreator: (creator) => set({ creator }),
      setPending: (pendingFirstLogin) => set({ pendingFirstLogin }),
      signOut: () => set({ creator: null, pendingFirstLogin: null }),
    }),
    {
      name: 'als-cc-session',
      onRehydrateStorage: () => (state) => {
        // Without "Remember me", the session only survives within the same browser tab session.
        if (state && state.creator && !state.remember && !sessionStorage.getItem(TAB_MARKER)) {
          state.signOut();
        }
      },
    },
  ),
);

export const currentCreatorId = () => useSession.getState().creator?.id ?? useSession.getState().pendingFirstLogin?.id ?? '';
