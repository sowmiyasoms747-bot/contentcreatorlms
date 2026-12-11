import * as D from '@radix-ui/react-dialog';
import { demoConfig } from '@/config';
import {
  BarChart3,
  Bell,
  BookOpen,
  Database,
  Gamepad2,
  Image,
  Layers,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  Send,
  SlidersHorizontal,
  SquareCheckBig,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/common/brand';
import { Tooltip } from '@/components/ui/tooltip';
import { useChrome } from '@/store/chrome';
import { useSession } from '@/store/session';
import { useIsPhone, useIsTablet } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';

export const NAV = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutGrid },
  { to: '/allocation', label: 'My Allocation', Icon: Layers },
  { to: '/courses', label: 'My Courses', Icon: BookOpen },
  { to: '/games', label: 'Game Activities', Icon: Gamepad2 },
  { to: '/quizzes', label: 'Quizzes & Tests', Icon: SquareCheckBig },
  { to: '/question-bank', label: 'Question Bank', Icon: Database },
  { to: '/media', label: 'Media Library', Icon: Image },
  { to: '/reviews', label: 'Reviews & Publishing', Icon: Send },
  { to: '/analytics', label: 'Analytics', Icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', Icon: Bell },
  { to: '/settings', label: 'Settings', Icon: SlidersHorizontal },
];

function NavItems({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {NAV.map(({ to, label, Icon }) => {
        const link = (
          <NavLink
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-ctl px-3 text-[15px] font-medium text-white/85 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                isActive && 'bg-white/15 font-semibold text-white',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <Icon className="size-[19px] shrink-0" aria-hidden />
            <span className={cn(collapsed && 'sr-only')}>{label}</span>
          </NavLink>
        );
        return <li key={to}>{collapsed ? <Tooltip content={label} side="right">{link}</Tooltip> : link}</li>;
      })}
    </ul>
  );
}

function LogoutButton({ collapsed }: { collapsed: boolean }) {
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  const btn = (
    <button
      type="button"
      onClick={() => {
        signOut();
        navigate('/login', { replace: true, state: { loggedOut: true } });
      }}
      className={cn(
        'flex h-11 w-full items-center gap-3 rounded-ctl px-3 text-[15px] font-medium text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
        collapsed && 'justify-center px-0',
      )}
    >
      <LogOut className="size-[19px]" aria-hidden />
      <span className={cn(collapsed && 'sr-only')}>Logout</span>
    </button>
  );
  return collapsed ? <Tooltip content="Logout" side="right">{btn}</Tooltip> : btn;
}

export function Sidebar() {
  const isPhone = useIsPhone();
  const isTablet = useIsTablet();
  const pref = useChrome((s) => s.collapsed);
  const setCollapsed = useChrome((s) => s.setCollapsed);
  const open = useChrome((s) => s.mobileNavOpen);
  const setOpen = useChrome((s) => s.setMobileNavOpen);

  if (isPhone) {
    return (
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-ink/50 data-[state=open]:animate-fade-in" />
          <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col bg-navy p-3 text-white data-[state=open]:animate-drawer-left focus:outline-none">
            <D.Title className="sr-only">Main menu</D.Title>
            <D.Description className="sr-only">Navigate the ALS portal</D.Description>
            <div className="mb-3 flex items-center gap-3 border-b border-white/10 px-1 pb-3">
              <Logo className="size-9" />
              <div className="flex-1">
                <p className="font-heading text-lg font-bold leading-none">ALS</p>
                <p className="text-[13px] text-white/75">{demoConfig.roleLabel}</p>
              </div>
              <D.Close aria-label="Close menu" className="rounded-ctl p-2 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <X className="size-5" />
              </D.Close>
            </div>
            <nav aria-label="Main" className="flex-1 overflow-y-auto">
              <NavItems collapsed={false} onNavigate={() => setOpen(false)} />
            </nav>
            <div className="border-t border-white/10 pt-3">
              <LogoutButton collapsed={false} />
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>
    );
  }

  // Tablet: icons only unless the user expands it. Desktop: the user's preference.
  const collapsed = isTablet ? !open : pref;
  const toggle = () => (isTablet ? setOpen(!open) : setCollapsed(!pref));
  return (
    <aside
      className={cn(
        'sticky top-0 flex h-screen shrink-0 flex-col bg-navy p-3 text-white transition-[width] duration-250',
        collapsed ? 'w-[68px]' : 'w-[248px]',
        isTablet && !collapsed && 'fixed z-40 shadow-pop',
      )}
      aria-label="Sidebar"
    >
      <div className={cn('mb-3 flex items-center gap-3 border-b border-white/10 pb-3', collapsed ? 'flex-col' : 'px-1')}>
        <Logo className="size-9" />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-bold leading-none">ALS</p>
            <p className="text-[13px] text-white/75">{demoConfig.roleLabel}</p>
          </div>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="flex size-9 items-center justify-center rounded-ctl border border-white/20 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <MenuIcon className="size-[18px]" />
        </button>
      </div>
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <NavItems collapsed={collapsed} onNavigate={isTablet ? () => setOpen(false) : undefined} />
      </nav>
      <div className="border-t border-white/10 pt-3">
        <LogoutButton collapsed={collapsed} />
      </div>
    </aside>
  );
}
