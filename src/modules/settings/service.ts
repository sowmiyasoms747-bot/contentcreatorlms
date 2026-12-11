import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { ActivityEntry, Preferences, PublicCreator, Session } from '@/types';

export const settingsService = {
  me: () => api.get<PublicCreator>('/me'),
  updateProfile: (patch: Partial<Pick<PublicCreator, 'name' | 'displayName' | 'mobile' | 'bio' | 'photo'>>) => mutation(api.patch<PublicCreator>('/me', patch)),
  preferences: () => api.get<Preferences>('/preferences'),
  updatePreferences: (patch: Partial<Omit<Preferences, 'creatorId'>>) => mutation(api.patch<Preferences>('/preferences', patch)),
  sessions: () => api.get<Session[]>('/sessions'),
  endSession: (id: string) => mutation(api.del(`/sessions/${id}`)),
  activity: () => api.get<ActivityEntry[]>('/activity'),
  resetDemo: () => mutation(api.post('/demo/reset')),
};
