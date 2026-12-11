import { cn } from '@/utils/cn';

export function Logo({ className }: { className?: string }) {
  return <img src="/brand/als-logo.svg" alt="ALS, Athena Learning Solutions" className={cn('size-10 rounded-[10px]', className)} />;
}

/** Hedgehog mascot. Only for the login page and student-facing previews. */
export function Mascot({ className, alt = 'ALS hedgehog mascot' }: { className?: string; alt?: string }) {
  return <img src="/brand/mascot.png" alt={alt} className={cn('select-none object-contain', className)} draggable={false} />;
}
