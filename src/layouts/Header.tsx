import { Bell, BookOpen, Database, FileText, Image as ImageIcon, KeyRound, LogOut, Menu as MenuIcon, Search, User, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { useQuery } from '@/hooks/useQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { dashboardService } from '@/modules/dashboard/service';
import { notificationService } from '@/modules/notifications/service';
import { useChrome } from '@/store/chrome';
import { useSession } from '@/store/session';
import type { SearchResult } from '@/types';
import { cn } from '@/utils/cn';
import { relativeTime } from '@/utils/format';
import { NotificationIcon } from '@/modules/notifications/NotificationIcon';

export function Header() {
  const crumbs = useChrome((s) => s.crumbs);
  const setMobileNav = useChrome((s) => s.setMobileNavOpen);
  const isPhone = useIsPhone();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur md:px-7">
      {isPhone && (
        <Button size="icon" variant="subtle" aria-label="Open menu" onClick={() => setMobileNav(true)}>
          <MenuIcon className="!size-5" />
        </Button>
      )}
      {isPhone && searchOpen ? (
        <div className="flex flex-1 items-center gap-2">
          <GlobalSearch autoFocus className="flex-1" />
          <Button size="icon" variant="subtle" aria-label="Close search" onClick={() => setSearchOpen(false)}>
            <X />
          </Button>
        </div>
      ) : (
        <>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-2 text-[15px]">
              {crumbs.map((c, i) => {
                const last = i === crumbs.length - 1;
                if (isPhone && !last) return null;
                return (
                  <li key={`${c.label}-${i}`} className={cn('flex min-w-0 items-center gap-2', last ? 'shrink' : 'shrink-0')}>
                    {i > 0 && !isPhone && (
                      <span className="text-muted" aria-hidden>
                        /
                      </span>
                    )}
                    {last || !c.to ? (
                      <span aria-current={last ? 'page' : undefined} className={cn('truncate', last ? 'font-semibold text-ink' : 'text-muted')}>
                        {c.label}
                      </span>
                    ) : (
                      <Link to={c.to} className="truncate text-muted hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        {c.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
          {isPhone ? (
            <Button size="icon" variant="subtle" aria-label="Search" onClick={() => setSearchOpen(true)}>
              <Search />
            </Button>
          ) : (
            <GlobalSearch className="w-[220px] lg:w-[340px]" />
          )}
          <Tooltip content="Everything here is mock data. Actions are simulated and saved only in this browser.">
            <span tabIndex={0} className="hidden shrink-0 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex">
              Demo data
            </span>
          </Tooltip>
          <NotificationBell />
          <ProfileMenu compact={isPhone} />
        </>
      )}
    </header>
  );
}

const KIND_ICON = { course: BookOpen, lesson: FileText, question: Database, media: ImageIcon };
const KIND_LABEL = { course: 'Courses', lesson: 'Lessons', question: 'Questions', media: 'Media' };

function GlobalSearch({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebounce(q, 250);
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const res = useQuery(() => dashboardService.search(debounced), [debounced], debounced.trim().length >= 2);
  const results: SearchResult[] = debounced.trim().length >= 2 ? (res.data ?? []) : [];
  useEffect(() => setActive(0), [debounced]);

  const go = (r: SearchResult) => {
    setOpen(false);
    setQ('');
    navigate(r.link);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active]!);
    } else if (e.key === 'Escape') setOpen(false);
  };
  const showPanel = open && q.trim().length >= 2;

  return (
    <Popover open={showPanel} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={cn('relative', className)}>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={showPanel}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showPanel && results[active] ? `${listId}-${active}` : undefined}
            aria-label="Search courses, lessons, questions and media"
            placeholder="Search courses, lessons, media…"
            value={q}
            autoFocus={autoFocus}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKey}
            className="h-10 w-full rounded-ctl border border-line bg-surface pl-9 pr-3 text-sm placeholder:text-muted/80 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </div>
      </PopoverAnchor>
      <PopoverContent align="start" className="w-[min(420px,calc(100vw-24px))] p-1" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div id={listId} role="listbox" aria-label="Search results" className="max-h-[60vh] overflow-y-auto">
          {res.loading && results.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">No matches for “{q}”.</p>
          ) : (
            (['course', 'lesson', 'question', 'media'] as const).map((kind) => {
              const group = results.map((r, i) => ({ r, i })).filter((x) => x.r.kind === kind);
              if (!group.length) return null;
              const Icon = KIND_ICON[kind];
              return (
                <div key={kind} role="group" aria-label={KIND_LABEL[kind]}>
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{KIND_LABEL[kind]}</p>
                  {group.map(({ r, i }) => (
                    <div
                      key={`${r.kind}-${r.id}`}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(r)}
                      className={cn('flex cursor-pointer items-start gap-3 rounded-[8px] px-3 py-2', i === active && 'bg-primary-soft')}
                    >
                      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{r.title}</span>
                        <span className="block truncate text-xs text-muted">{r.subtitle}</span>
                      </span>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NotificationBell() {
  const q = useQuery(() => notificationService.list(), []);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const list = q.data ?? [];
  const unread = list.filter((n) => !n.read).length;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifications, ${unread} unread`}
          className="relative flex size-10 shrink-0 items-center justify-center rounded-ctl border border-line bg-surface text-ink hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[11px] font-bold text-white" aria-hidden>
              {unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(380px,calc(100vw-24px))]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="font-heading font-semibold">Notifications</p>
          <Button size="sm" variant="ghost" disabled={unread === 0} onClick={() => notificationService.markAllRead()}>
            Mark all read
          </Button>
        </div>
        <ul className="max-h-[360px] overflow-y-auto">
          {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">You’re all caught up.</li>}
          {list.slice(0, 6).map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  if (!n.read) notificationService.markRead(n.id);
                  if (n.link) navigate(n.link);
                }}
                className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-bg focus-visible:bg-bg focus-visible:outline-none"
              >
                <NotificationIcon tone={n.tone} category={n.category} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm', n.read ? 'text-ink' : 'font-semibold text-ink')}>{n.title}</span>
                  <span className="block text-xs text-muted">{relativeTime(n.at)}</span>
                </span>
                {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-line p-2">
          <Button variant="ghost" className="w-full" onClick={() => { setOpen(false); navigate('/notifications'); }}>
            View all notifications
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu({ compact }: { compact: boolean }) {
  const creator = useSession((s) => s.creator);
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  if (!creator) return null;
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={`Profile menu for ${creator.name}, ${creator.id}`}
          className="flex shrink-0 items-center gap-2.5 rounded-ctl border border-line bg-surface p-1 pr-1 hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:pr-3"
        >
          <Avatar name={creator.name} photo={creator.photo} />
          {!compact && (
            <span className="hidden text-left md:block">
              <span className="block text-sm font-semibold leading-tight text-ink">{creator.name}</span>
              <span className="block text-xs text-muted">{creator.id}</span>
            </span>
          )}
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>
          <span className="block text-sm font-semibold text-ink">{creator.name}</span>
          <span className="block">Creator ID {creator.id}</span>
        </MenuLabel>
        <MenuSeparator />
        <MenuItem icon={<User />} onSelect={() => navigate('/settings/profile')}>
          My profile
        </MenuItem>
        <MenuItem icon={<KeyRound />} onSelect={() => navigate('/settings/security')}>
          Security and password
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          icon={<LogOut />}
          destructive
          onSelect={() => {
            signOut();
            navigate('/login', { replace: true, state: { loggedOut: true } });
          }}
        >
          Logout
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
