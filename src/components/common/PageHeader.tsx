import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function PageHeader({ title, subtitle, actions, chip, className }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; chip?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between', className)}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-[24px] font-bold leading-tight text-ink md:text-[28px]">{title}</h1>
          {chip}
        </div>
        {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
