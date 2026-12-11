import { api } from '@/services/http';
import type { DashboardData } from '@/types/api';
import type { SearchResult } from '@/types';

export const dashboardService = {
  get: () => api.get<DashboardData>('/dashboard'),
  search: (q: string) => api.get<SearchResult[]>(`/search?q=${encodeURIComponent(q)}`),
};
