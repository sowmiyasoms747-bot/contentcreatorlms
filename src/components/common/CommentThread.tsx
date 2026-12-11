import { useState } from 'react';
import type { ReviewComment } from '@/types';
import { Avatar } from './Avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { StatusChip } from '@/components/ui/status-chip';
import { relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';

export function CommentThread({
  comment,
  onGoToLesson,
  onReply,
  onResolve,
  canAct = true,
}: {
  comment: ReviewComment;
  onGoToLesson?: () => void;
  onReply: (text: string) => Promise<void>;
  onResolve: (reopen: boolean) => Promise<void>;
  canAct?: boolean;
}) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const resolved = comment.status === 'Resolved';
  return (
    <article className={cn('rounded-card border border-line p-4', resolved && 'bg-[#FAFBFD]')}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Avatar name={comment.authorName} size="sm" className="bg-primary-soft text-primary" />
        <span className={cn('font-semibold', resolved ? 'text-muted' : 'text-ink')}>{comment.authorName}</span>
        <span className="text-xs text-muted">· {comment.location}</span>
        <span className="text-xs text-muted">· {relativeTime(comment.at)}</span>
        <StatusChip status={comment.status} size="sm" className="ml-auto" />
      </header>
      <p className={cn('mt-2.5 text-[15px] leading-relaxed', resolved ? 'text-muted' : 'text-ink')}>{comment.text}</p>
      {comment.replies.length > 0 && (
        <ul className="mt-3 space-y-2 border-l-2 border-line pl-3">
          {comment.replies.map((r, i) => (
            <li key={i} className="text-sm">
              <span className="font-semibold text-ink">{r.authorName}</span> <span className="text-xs text-muted">{relativeTime(r.at)}</span>
              <p className="text-ink">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
      {replying && (
        <form
          className="mt-3 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setBusy(true);
            try {
              await onReply(text.trim());
              setText('');
              setReplying(false);
            } catch {
              // The caller reports the error; keep the draft so nothing typed is lost.
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="sr-only" htmlFor={`reply-${comment.id}`}>
            Reply to {comment.authorName}
          </label>
          <Textarea id={`reply-${comment.id}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply…" className="min-h-[70px]" autoFocus />
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>
              Send reply
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setReplying(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {canAct && !replying && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {onGoToLesson && (
            <Button size="sm" variant="secondary" onClick={onGoToLesson}>
              Go to lesson
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setReplying(true)}>
            Reply
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onResolve(resolved);
              } finally {
                setBusy(false);
              }
            }}
          >
            {resolved ? 'Reopen' : 'Mark resolved'}
          </Button>
        </div>
      )}
    </article>
  );
}
