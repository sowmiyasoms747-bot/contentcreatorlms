import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePermission } from '@/hooks/useCreator';
import { PERMISSION_LABELS, type PermissionKey } from '@/types';
import { cn } from '@/utils/cn';

export const permissionReason = (key: PermissionKey) => `${PERMISSION_LABELS[key]} is not granted for your account. Ask your Super Admin.`;

/**
 * Renders children when the creator has the permission. Otherwise renders `fallback`
 * (typically the same control disabled with a reason). UI-only: real enforcement is a backend task.
 */
export function PermissionGate({ permission, children, fallback }: { permission: PermissionKey; children: ReactNode; fallback?: (reason: string) => ReactNode }) {
  const ok = usePermission(permission);
  if (ok) return <>{children}</>;
  return <>{fallback ? fallback(permissionReason(permission)) : null}</>;
}

export function PermissionBanner({ permission, className }: { permission: PermissionKey; className?: string }) {
  const ok = usePermission(permission);
  if (ok) return null;
  return (
    <div role="status" className={cn('mb-5 flex items-start gap-3 rounded-card border border-line bg-neutral-soft px-4 py-3 text-sm text-neutral', className)}>
      <Lock className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong className="font-semibold text-ink">{PERMISSION_LABELS[permission]} is locked.</strong> Your Super Admin has not granted this permission, so you can look
        but not create or change anything here. Use “Request change” on My Allocation to ask for it.
      </p>
    </div>
  );
}
