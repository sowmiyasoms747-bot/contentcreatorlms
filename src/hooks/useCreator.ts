import { useSession } from '@/store/session';
import type { PermissionKey, PublicCreator } from '@/types';

export function useCreator(): PublicCreator {
  const c = useSession((s) => s.creator);
  if (!c) throw new Error('useCreator used outside an authenticated route');
  return c;
}

export function usePermission(key: PermissionKey): boolean {
  return useSession((s) => !!s.creator?.permissions[key]);
}
