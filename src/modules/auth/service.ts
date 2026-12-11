import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { PublicCreator } from '@/types';

export const authService = {
  login: (role: string, userId: string, password: string) =>
    api.post<{ creator: PublicCreator; mustChangePassword: boolean }>('/auth/login', { role, userId, password }),
  setFirstPassword: (creatorId: string, password: string) => api.post<{ creator: PublicCreator }>('/auth/first-password', { creatorId, password }),
  forgot: (userId: string) => api.post<{ message: string }>('/auth/forgot', { userId }),
  changePassword: (current: string, next: string) => mutation(api.post('/auth/change-password', { current, next })),
};
