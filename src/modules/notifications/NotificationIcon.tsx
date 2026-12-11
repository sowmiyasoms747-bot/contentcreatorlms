import { Bell, CheckCircle2, Info, Megaphone, MessageSquareWarning, ShieldCheck } from 'lucide-react';
import type { AppNotification } from '@/types';
import { cn } from '@/utils/cn';

export function NotificationIcon({ tone, category }: Pick<AppNotification, 'tone' | 'category'>) {
  const Icon =
    tone === 'error' ? MessageSquareWarning : tone === 'success' ? CheckCircle2 : category === 'announcements' ? Megaphone : category === 'system' ? (tone === 'neutral' ? ShieldCheck : Info) : Bell;
  const cls = { success: 'bg-success-soft text-success', warning: 'bg-warning-soft text-warning', error: 'bg-error-soft text-error', info: 'bg-info-soft text-info', neutral: 'bg-neutral-soft text-neutral' }[tone];
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-ctl', cls)} aria-hidden>
      <Icon className="size-[18px]" />
    </span>
  );
}
