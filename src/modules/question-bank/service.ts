import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { QuestionWithUsage } from '@/types/api';
import type { Question } from '@/types';

export type QuestionInput = Omit<Question, 'id' | 'creatorId' | 'createdAt' | 'updatedAt' | 'correctRate'>;

export const questionService = {
  list: () => api.get<QuestionWithUsage[]>('/questions'),
  create: (input: QuestionInput & { quizId?: string }) => mutation(api.post<QuestionWithUsage>('/questions', input)),
  update: (id: string, patch: Partial<QuestionInput>) => mutation(api.patch<QuestionWithUsage>(`/questions/${id}`, patch)),
  remove: (id: string) => mutation(api.del(`/questions/${id}`)),
  importRows: (rows: QuestionInput[]) => mutation(api.post<{ created: string[] }>('/questions/import', { rows })),
};
