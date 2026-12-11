import { cn } from '@/utils/cn';

export function ProgressBar({
  value,
  className,
  tone = 'primary',
  label,
  size = 'md',
}: {
  value: number;
  className?: string;
  tone?: 'primary' | 'navy' | 'success' | 'warning' | 'error';
  label?: string;
  size?: 'sm' | 'md';
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = { primary: 'bg-primary', navy: 'bg-navy', success: 'bg-success', warning: 'bg-accent', error: 'bg-error' }[tone];
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('w-full overflow-hidden rounded-full bg-[#E6ECF5]', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${v}%` }} />
    </div>
  );
}
