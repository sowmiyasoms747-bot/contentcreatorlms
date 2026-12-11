import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { QuizDetail, QuizSummary } from '@/types/api';
import type { Quiz } from '@/types';

export const quizService = {
  list: () => api.get<QuizSummary[]>('/quizzes'),
  get: (id: string) => api.get<QuizDetail>(`/quizzes/${id}`),
  create: (input: { title: string; classNo: number; syllabusChapterId?: string; kind?: Quiz['kind']; courseId?: string; lessonId?: string }) =>
    mutation(api.post<Quiz>('/quizzes', input)),
  update: (id: string, patch: Partial<Omit<Quiz, 'id' | 'creatorId'>> & { courseId?: string; lessonId?: string }) =>
    mutation(api.patch<Quiz>(`/quizzes/${id}`, patch)),
  remove: (id: string) => mutation(api.del(`/quizzes/${id}`)),
};
