import * as P from '@radix-ui/react-popover';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;

export function PopoverContent({ children, className, align = 'end', onOpenAutoFocus }: { children: ReactNode; className?: string; align?: 'start' | 'end' | 'center'; onOpenAutoFocus?: (e: Event) => void }) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={8}
        onOpenAutoFocus={onOpenAutoFocus}
        className={cn('z-[60] rounded-card border border-line bg-surface shadow-pop focus:outline-none data-[state=open]:animate-fade-in', className)}
      >
        {children}
      </P.Content>
    </P.Portal>
  );
}
