import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'resource';

const toneClass: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
  info: 'bg-info-soft text-info',
  neutral: 'bg-neutral-soft text-neutral',
  resource: 'bg-resource-soft text-resource',
};

const STATUS_TONE: Record<string, Tone> = {
  Draft: 'neutral',
  'Not started': 'neutral',
  Locked: 'neutral',
  Superseded: 'neutral',
  Withdrawn: 'neutral',
  'Not used': 'neutral',
  Submitted: 'info',
  Processing: 'info',
  Uploading: 'info',
  'In review': 'warning',
  'Changes requested': 'error',
  Flagged: 'error',
  Open: 'error',
  Approved: 'success',
  Published: 'success',
  Ready: 'success',
  Resolved: 'success',
  Available: 'success',
  Active: 'success',
  Easy: 'success',
  Medium: 'warning',
  Hard: 'error',
};

/** Status chips always pair colour with a word. */
export function StatusChip({ status, tone, children, className, size = 'md' }: { status?: string; tone?: Tone; children?: ReactNode; className?: string; size?: 'sm' | 'md' }) {
  const t = tone ?? (status ? STATUS_TONE[status] : undefined) ?? 'neutral';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-semibold',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        toneClass[t],
        className,
      )}
    >
      {children ?? status}
    </span>
  );
}
