import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { AllocationRequest, Curriculum, GameTemplate } from '@/types';

export const allocationService = {
  curriculum: () => api.get<Curriculum>('/curriculum'),
  templates: () => api.get<GameTemplate[]>('/templates'),
  requestChange: (input: { classes: number[]; subjects: string[]; reason: string }) =>
    mutation(api.post<AllocationRequest>('/allocation-requests', input)),
};
