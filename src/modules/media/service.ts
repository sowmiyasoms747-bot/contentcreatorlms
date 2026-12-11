import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { MediaWithUsage } from '@/types/api';
import type { MediaItem, MediaType } from '@/types';

export const mediaService = {
  list: () => api.get<MediaWithUsage[]>('/media'),
  /** Simulated upload: only file name, type and size are sent; no bytes leave the browser. */
  upload: (files: { name: string; type: MediaType; sizeMb: number }[]) => mutation(api.post<MediaItem[]>('/media', { files })),
  replace: (id: string, file: { name: string; sizeMb: number }) => mutation(api.patch<MediaWithUsage>(`/media/${id}`, { replace: file })),
  setAlt: (id: string, altText: string) => mutation(api.patch<MediaWithUsage>(`/media/${id}`, { altText })),
  remove: (id: string) => mutation(api.del(`/media/${id}`)),
};
