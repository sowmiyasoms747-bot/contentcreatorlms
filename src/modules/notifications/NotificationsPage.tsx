import { CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState } from '@/components/common/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SkeletonRows } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { useCrumbs } from '@/store/chrome';
import type { AppNotification } from '@/types';
import { relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { NotificationIcon } from './NotificationIcon';
import { notificationService } from './service';

const TABS = ['all', 'unread', 'reviews', 'announcements', 'system'] as const;
const LABEL: Record<(typeof TABS)[number], string> = { all: 'All', unread: 'Unread', reviews: 'Reviews', announcements: 'Announcements', system: 'System' };

export default function NotificationsPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Notifications' }]);
  const navigate = useNavigate();
  const q = useQuery(() => notificationService.list(), []);
  const [tab, setTab] = useUrlParam('tab', 'all');
  const all = [...(q.data ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  const count = (t: (typeof TABS)[number]) => all.filter((n) => (t === 'all' ? true : t === 'unread' ? !n.read : n.category === t)).length;
  const list = all.filter((n) => (tab === 'all' ? true : tab === 'unread' ? !n.read : n.category === tab));
  const unread = all.filter((n) => !n.read).length;

  const open = async (n: AppNotification) => {
    if (!n.read) await notificationService.markRead(n.id).catch(() => undefined);
    if (n.link) navigate(n.link);
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Review decisions, announcements from ALS and account activity."
        actions={
          <Button
            variant="secondary"
            disabledReason={unread ? null : 'Everything is already read.'}
            onClick={async () => {
              await notificationService.markAllRead();
              toast.success('All notifications marked as read');
            }}
          >
            <CheckCheck /> Mark all read
          </Button>
        }
      />
      <Tabs ariaLabel="Notification filters" className="mb-4" value={tab} onChange={setTab} items={TABS.map((t) => ({ value: t, label: LABEL[t], count: count(t) }))} />
      <Card className="overflow-hidden">
        {q.error && !q.data ? (
          <ErrorState message={q.error.message} onRetry={q.refetch} />
        ) : !q.data ? (
          <SkeletonRows rows={5} className="p-5" />
        ) : list.length === 0 ? (
          <EmptyState title={tab === 'unread' ? 'You are all caught up' : 'No notifications'} description={tab === 'unread' ? 'No unread notifications.' : 'Nothing in this category yet.'} />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={cn('flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary', !n.read && 'bg-primary-soft/40')}
                >
                  <NotificationIcon tone={n.tone} category={n.category} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[15px]', n.read ? 'text-ink' : 'font-semibold text-ink')}>{n.title}</span>
                    <span className="block text-sm text-muted">{n.detail}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {relativeTime(n.at)} · {LABEL[n.category]}
                    </span>
                  </span>
                  {!n.read && (
                    <>
                      <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-hidden />
                      <span className="sr-only">Unread</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
