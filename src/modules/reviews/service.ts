import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { SubmissionDetail, SubmissionListItem } from '@/types/api';

export const reviewService = {
  list: () => api.get<SubmissionListItem[]>('/submissions'),
  get: (id: string) => api.get<SubmissionDetail>(`/submissions/${id}`),
  reply: (id: string, commentId: string, text: string) => mutation(api.post(`/submissions/${id}/comments/${commentId}/reply`, { text })),
  resolve: (id: string, commentId: string, reopen = false) => mutation(api.post(`/submissions/${id}/comments/${commentId}/resolve`, { reopen })),
  /** Dev-only stand-in for the Super Admin portal. */
  simulateDecision: (id: string, decision: 'approve' | 'changes', reason?: string, comments?: string[]) =>
    mutation(api.post(`/submissions/${id}/simulate-decision`, { decision, reason, comments })),
};
