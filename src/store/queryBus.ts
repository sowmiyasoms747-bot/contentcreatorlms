import { create } from 'zustand';

/** A tiny invalidation bus, like react-query's invalidateQueries. Services call invalidate() after a mutation. */
interface QueryBus {
  tick: number;
  invalidate: () => void;
}

export const useQueryBus = create<QueryBus>((set) => ({
  tick: 0,
  invalidate: () => set((s) => ({ tick: s.tick + 1 })),
}));

export const invalidate = () => useQueryBus.getState().invalidate();
