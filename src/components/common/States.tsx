import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SkeletonRows } from '@/components/ui/skeleton';
import type { QueryState } from '@/hooks/useQuery';
import { cn } from '@/utils/cn';

export function EmptyState({ title, description, action, icon, className }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary [&_svg]:size-6">{icon ?? <Inbox />}</div>
      <p className="font-heading text-base font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry: () => void; className?: string }) {
  const [params, setParams] = useSearchParams();
  const simulated = params.get('mockError') === '1';
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-error-soft text-error">
        <AlertTriangle className="size-6" />
      </div>
      <p className="font-heading text-base font-semibold text-ink">Something went wrong</p>
      <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
      <Button
        variant="secondary"
        className="mt-4"
        onClick={() => {
          if (simulated) {
            const next = new URLSearchParams(params);
            next.delete('mockError');
            setParams(next, { replace: true });
          }
          setTimeout(onRetry, 0);
        }}
      >
        <RefreshCw /> Retry
      </Button>
      {simulated && <p className="mt-2 text-xs text-muted">Retry clears the simulated error.</p>}
    </div>
  );
}

/** Renders loading skeleton, error with retry, or the children with data. */
export function QueryView<T>({ q, children, skeleton, isEmpty, empty }: { q: QueryState<T>; children: (data: T) => ReactNode; skeleton?: ReactNode; isEmpty?: (d: T) => boolean; empty?: ReactNode }) {
  if (q.loading && q.data === undefined) return <>{skeleton ?? <SkeletonRows />}</>;
  if (q.error && q.data === undefined) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  if (q.data === undefined) return null;
  if (isEmpty && isEmpty(q.data)) return <>{empty}</>;
  return <>{children(q.data)}</>;
}
