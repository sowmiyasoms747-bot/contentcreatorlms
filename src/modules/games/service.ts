import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { GameSummary } from '@/types/api';
import type { GameActivity } from '@/types';

export type GameInput = Pick<GameActivity, 'templateId' | 'title' | 'classNo' | 'config' | 'settings' | 'status'> & {
  courseId?: string;
  lessonId?: string;
};

export const gameService = {
  list: () => api.get<GameSummary[]>('/games'),
  get: (id: string) => api.get<GameSummary>(`/games/${id}`),
  create: (input: GameInput) => mutation(api.post<GameActivity>('/games', input)),
  update: (id: string, input: Partial<GameInput>) => mutation(api.patch<GameActivity>(`/games/${id}`, input)),
  remove: (id: string) => mutation(api.del(`/games/${id}`)),
};
