import { api } from '@/services/http';
import type { AnalyticsData } from '@/types/api';

export const analyticsService = {
  get: (range: string, course: string) => api.get<AnalyticsData>(`/analytics?range=${range}&course=${course}`),
};
