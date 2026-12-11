import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

export function KpiCard({ label, value, hint, hintTone = 'muted', to, className }: { label: string; value: ReactNode; hint?: ReactNode; hintTone?: 'muted' | 'success' | 'warning' | 'error'; to?: string; className?: string }) {
  const tone = { muted: 'text-muted', success: 'text-success', warning: 'text-warning', error: 'text-error' }[hintTone];
  const inner = (
    <>
      <p className="text-[13px] text-muted md:text-sm">{label}</p>
      <p className="mt-2 font-heading text-2xl font-bold text-ink md:text-[28px]">{value}</p>
      {hint && <p className={cn('mt-1.5 text-[12px] font-semibold md:text-[13px]', tone)}>{hint}</p>}
    </>
  );
  const cls = cn('block rounded-card border border-line bg-surface p-4 shadow-card md:p-5', className);
  return to ? (
    <Link to={to} className={cn(cls, 'transition-colors duration-150 hover:border-primary/50 hover:bg-[#FBFCFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary')}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function StatTile({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-ctl bg-bg px-3 py-3', className)}>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-heading text-xl font-bold text-ink">{value}</p>
    </div>
  );
}
