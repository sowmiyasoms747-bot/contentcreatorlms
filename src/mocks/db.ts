import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Db } from '@/types';
import { buildSeed } from './seed';

interface DbState {
  db: Db;
  /** Apply a change to a copy of the db and commit it only if the recipe does not throw. */
  mutate: <T>(recipe: (draft: Db) => T) => T;
  reset: () => void;
}

export const DB_STORAGE_KEY = 'als-cc-demo-db';

export const useDb = create<DbState>()(
  persist(
    (set, get) => ({
      db: buildSeed(),
      mutate: (recipe) => {
        const draft = structuredClone(get().db);
        const result = recipe(draft);
        set({ db: draft });
        return result;
      },
      reset: () => set({ db: buildSeed() }),
    }),
    { name: DB_STORAGE_KEY, version: 4, partialize: (s) => ({ db: s.db }), migrate: () => ({ db: buildSeed() }) },
  ),
);
