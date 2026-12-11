import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { AppNotification } from '@/types';

export const notificationService = {
  list: () => api.get<AppNotification[]>('/notifications'),
  markRead: (id: string) => mutation(api.post(`/notifications/${id}/read`)),
  markAllRead: () => mutation(api.post('/notifications/read-all')),
};
