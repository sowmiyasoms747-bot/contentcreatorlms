import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

export function Avatar({ name, photo, size = 'md', className }: { name: string; photo?: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const s = { sm: 'size-7 text-[11px]', md: 'size-9 text-[13px]', lg: 'size-16 text-xl' }[size];
  if (photo) return <img src={photo} alt="" className={cn('rounded-ctl object-cover', s, className)} />;
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-ctl bg-navy font-semibold text-white', s, className)}>
      {initials(name)}
    </span>
  );
}
