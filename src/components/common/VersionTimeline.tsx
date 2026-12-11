import type { VersionEntry } from '@/types';
import { StatusChip } from '@/components/ui/status-chip';
import { formatDate } from '@/utils/format';
import { cn } from '@/utils/cn';

const dot: Record<string, string> = {
  Draft: 'bg-[#B8C3D9]',
  Superseded: 'bg-[#B8C3D9]',
  Withdrawn: 'bg-[#B8C3D9]',
  Submitted: 'bg-info',
  'In review': 'bg-accent',
  'Changes requested': 'bg-error',
  Approved: 'bg-success',
  Published: 'bg-success',
};

export function VersionTimeline({ versions, current, selected, onSelect }: { versions: VersionEntry[]; current: number; selected?: number; onSelect?: (v: number) => void }) {
  return (
    <ol className="divide-y divide-line">
      {versions.map((v) => {
        const label = v.status === 'Superseded' ? 'Previous' : v.status;
        const isSel = selected === v.version;
        const content = (
          <>
            <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', dot[v.status] ?? 'bg-[#B8C3D9]')} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">
                v{v.version}
                {v.version === current && v.status === 'Draft' ? ' (draft)' : ''}
              </span>
              <span className="block text-[13px] text-muted">
                {v.note || '—'} · {formatDate(v.at)}
              </span>
            </span>
            <StatusChip status={v.status === 'Superseded' ? 'Superseded' : v.status} size="sm">
              {label}
            </StatusChip>
          </>
        );
        return (
          <li key={v.version}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(v.version)}
                aria-pressed={isSel}
                className={cn('flex w-full items-start gap-3 rounded-ctl px-2 py-3 text-left transition-colors hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', isSel && 'bg-primary-soft')}
              >
                {content}
              </button>
            ) : (
              <div className="flex items-start gap-3 px-2 py-3">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
