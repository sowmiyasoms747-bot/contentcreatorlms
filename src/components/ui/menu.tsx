import * as M from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Tooltip } from './tooltip';

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;

export function MenuContent({ children, align = 'end', className }: { children: ReactNode; align?: 'start' | 'end' | 'center'; className?: string }) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={6}
        className={cn('z-[60] min-w-[200px] rounded-ctl border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-fade-in', className)}
      >
        {children}
      </M.Content>
    </M.Portal>
  );
}

export function MenuItem({
  children,
  onSelect,
  disabledReason,
  destructive,
  icon,
}: {
  children: ReactNode;
  onSelect?: () => void;
  disabledReason?: string | null;
  destructive?: boolean;
  icon?: ReactNode;
}) {
  const item = (
    <M.Item
      disabled={!!disabledReason}
      onSelect={onSelect}
      className={cn(
        'flex cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm outline-none data-[highlighted]:bg-primary-soft data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 [&_svg]:size-4',
        destructive ? 'text-error data-[highlighted]:bg-error-soft' : 'text-ink',
      )}
    >
      {icon}
      <span className="flex-1">{children}</span>
      {disabledReason && <span className="sr-only">Unavailable: {disabledReason}</span>}
    </M.Item>
  );
  return disabledReason ? (
    <Tooltip content={disabledReason} side="left">
      <div>{item}</div>
    </Tooltip>
  ) : (
    item
  );
}

export function MenuSeparator() {
  return <M.Separator className="my-1 h-px bg-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <M.Label className="px-3 py-2 text-xs text-muted">{children}</M.Label>;
}
