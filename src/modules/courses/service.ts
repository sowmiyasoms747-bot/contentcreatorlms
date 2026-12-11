import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { CourseSummary } from '@/types/api';
import type { CourseChapter, Submission } from '@/types';

export const courseService = {
  list: () => api.get<CourseSummary[]>('/courses'),
  get: (id: string) => api.get<CourseSummary>(`/courses/${id}`),
  create: (input: { classNo: number; syllabusChapterId: string; title: string; description: string; coverImage?: string }) =>
    mutation(api.post<CourseSummary>('/courses', input)),
  update: (id: string, patch: { title?: string; description?: string; chapters?: CourseChapter[]; lastEditedLessonId?: string; logAction?: string }) =>
    mutation(api.patch<CourseSummary>(`/courses/${id}`, patch)),
  duplicate: (id: string) => mutation(api.post<CourseSummary>(`/courses/${id}/duplicate`)),
  remove: (id: string) => mutation(api.del(`/courses/${id}`)),
  newVersion: (id: string) => mutation(api.post<CourseSummary>(`/courses/${id}/new-version`)),
  restore: (id: string, version: number) => mutation(api.post<CourseSummary>(`/courses/${id}/restore`, { version })),
  submit: (id: string, note: string) => mutation(api.post<{ submission: Submission; course: CourseSummary }>(`/courses/${id}/submit`, { note })),
  withdraw: (id: string) => mutation(api.post<CourseSummary>(`/courses/${id}/withdraw`)),
};
