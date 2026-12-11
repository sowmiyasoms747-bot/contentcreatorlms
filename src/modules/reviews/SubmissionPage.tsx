import { AlertCircle, GitCompare, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CommentThread } from '@/components/common/CommentThread';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState } from '@/components/common/States';
import { VersionTimeline } from '@/components/common/VersionTimeline';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useQuery } from '@/hooks/useQuery';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { CourseChapter, Lesson } from '@/types';
import type { CourseSummary } from '@/types/api';
import { isEditable, LESSON_TYPE_LABEL } from '@/utils/course';
import { formatDate, plural } from '@/utils/format';
import { reviewService } from './service';

export default function SubmissionPage() {
  const { submissionId = '' } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const sub = useQuery(() => reviewService.get(submissionId), [submissionId]);
  const s = sub.data;
  const course = s?.course ?? null;
  const [selected, setSelected] = useState<number | undefined>();
  const [restore, setRestore] = useState<number | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Reviews & Publishing', to: '/reviews' }, { label: s ? `${course?.title ?? 'Course'} v${s.version}` : submissionId }]);

  useEffect(() => {
    if (hash === '#history' && s) document.getElementById('history')?.scrollIntoView({ block: 'start' });
  }, [hash, s]);

  if (sub.error && !s) return <ErrorState message={sub.error.message} onRetry={sub.refetch} />;
  if (!s) return <Skeleton className="h-[60vh] rounded-card" />;

  const open = s.comments.filter((c) => c.status === 'Open').length;
  const canFix = !!course && isEditable(course.status);
  const isCurrentRound = !!course && s.status === 'Changes requested' && course.version === s.version + 1;
  const selEntry = course?.versions.find((v) => v.version === selected);
  const restoreReason = !course
    ? 'The course was deleted.'
    : course.status === 'In review' || course.status === 'Submitted'
      ? 'Withdraw the submission before restoring a version.'
      : !selEntry
        ? 'Select a version in the list first.'
        : !selEntry.snapshot
          ? `v${selEntry.version} has no saved content to restore.`
          : selEntry.version === course.version
            ? 'This is the version you are editing.'
            : null;

  return (
    <>
      <PageHeader
        title={`${course?.title ?? 'Deleted course'} v${s.version}`}
        chip={<StatusChip status={s.status} />}
        subtitle={`${s.id} · Submitted ${formatDate(s.submittedAt)} · Reviewer ${s.reviewerName}${s.decidedAt ? ` · Decided ${formatDate(s.decidedAt)}` : ''}`}
        actions={
          <>
            <Button variant="secondary" disabledReason={course ? null : 'The course was deleted.'} onClick={() => setCompareOpen(true)}>
              <GitCompare /> Compare versions
            </Button>
            {course?.liveVersion && (
              <Button variant="secondary" onClick={() => navigate(`/courses/${course.id}/preview`)}>
                View live
              </Button>
            )}
            {s.status === 'Changes requested' && (
              <Button disabledReason={canFix ? null : `The course is ${course?.status ?? 'deleted'}; it cannot be edited now.`} onClick={() => navigate(`/courses/${course!.id}/build`)}>
                <Wrench /> Fix in builder
              </Button>
            )}
          </>
        }
      />
      {s.status === 'Changes requested' && (
        <div role="alert" className="mb-4 flex gap-3 rounded-card border border-error/30 bg-error-soft px-4 py-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-error" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold text-error">Changes requested by {s.reviewerName}</p>
            <p className="mt-0.5 text-ink">{s.reason ?? 'See the comments below.'}</p>
            {isCurrentRound && <p className="mt-1 text-muted">Your fixes go into v{course!.version}. Resolve each comment, then submit again from the builder.</p>}
          </div>
        </div>
      )}
      {s.note && (
        <p className="mb-4 rounded-card bg-bg px-4 py-3 text-sm">
          <span className="font-semibold">Your note to the reviewer:</span> {s.note}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Reviewer comments" subtitle={s.comments.length ? `${plural(open, 'open comment')} · ${s.comments.length - open} resolved` : undefined} />
          <div className="space-y-3 p-5 pt-4">
            {s.comments.length === 0 ? (
              <EmptyState title="No comments" description={s.status === 'In review' || s.status === 'Submitted' ? 'Comments appear here when Super Admin reviews this version.' : 'The reviewer left no comments on this version.'} />
            ) : (
              s.comments.map((c) => (
                <CommentThread
                  key={c.id}
                  comment={c}
                  canAct={s.status === 'Changes requested'}
                  onGoToLesson={c.lessonId && course ? () => navigate(`/courses/${course.id}/build/${c.lessonId}`) : undefined}
                  onReply={async (text) => {
                    try {
                      await reviewService.reply(s.id, c.id, text);
                      toast.success('Reply added');
                    } catch (e) {
                      toast.error(e instanceof ApiError ? e.message : 'Could not reply.');
                      throw e;
                    }
                  }}
                  onResolve={async (reopen) => {
                    try {
                      await reviewService.resolve(s.id, c.id, reopen);
                      toast.success(reopen ? 'Comment reopened' : 'Comment marked resolved');
                    } catch (e) {
                      toast.error(e instanceof ApiError ? e.message : 'Could not update the comment.');
                    }
                  }}
                />
              ))
            )}
          </div>
        </Card>
        <Card id="history" className="scroll-mt-24">
          <CardHeader title="Version history" subtitle="Select a version to restore it as a new draft." />
          {course ? (
            <>
              <div className="px-5 pt-2">
                <VersionTimeline versions={course.versions} current={course.version} selected={selected} onSelect={setSelected} />
              </div>
              <div className="flex justify-end border-t border-line p-4">
                <Button variant="secondary" disabledReason={restoreReason} onClick={() => setRestore(selected!)}>
                  Restore v{selected ?? '…'}
                </Button>
              </div>
            </>
          ) : (
            <p className="p-5 text-sm text-muted">The course was deleted.</p>
          )}
        </Card>
      </div>

      {course && <CompareModal open={compareOpen} onOpenChange={setCompareOpen} course={course} base={s.version} />}
      <ConfirmDialog
        open={restore !== null}
        onOpenChange={(o) => !o && setRestore(null)}
        title={`Restore v${restore}?`}
        confirmLabel={`Restore v${restore}`}
        description={
          <>
            The content of <strong>{course?.title} v{restore}</strong> replaces your current draft{course?.status === 'Published' ? ` as a new draft v${(course?.version ?? 0) + 1}. The live version stays published until the new one is approved.` : `. The draft v${course?.version} content is overwritten.`}
          </>
        }
        onConfirm={async () => {
          try {
            const res = await courseService.restore(course!.id, restore!);
            toast.success(`Restored v${restore} into draft v${res.version}`);
            setSelected(undefined);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not restore.');
          }
        }}
      />
    </>
  );
}

type Change = { kind: 'Added' | 'Removed' | 'Changed' | 'Renamed'; lesson: Lesson; detail?: string };

export function diffChapters(from: CourseChapter[], to: CourseChapter[]): Change[] {
  const flat = (cs: CourseChapter[]) => new Map(cs.flatMap((c) => c.lessons.map((l) => [l.id, l] as const)));
  const a = flat(from);
  const b = flat(to);
  const out: Change[] = [];
  for (const [id, l] of b) {
    const old = a.get(id);
    if (!old) out.push({ kind: 'Added', lesson: l });
    else {
      const { title: t1, updatedAt: _u1, ...r1 } = old;
      const { title: t2, updatedAt: _u2, ...r2 } = l;
      if (t1 !== t2) out.push({ kind: 'Renamed', lesson: l, detail: `was “${t1}”` });
      else if (JSON.stringify(r1) !== JSON.stringify(r2)) out.push({ kind: 'Changed', lesson: l });
    }
  }
  for (const [id, l] of a) if (!b.has(id)) out.push({ kind: 'Removed', lesson: l });
  return out;
}

function CompareModal({ open, onOpenChange, course, base }: { open: boolean; onOpenChange: (o: boolean) => void; course: CourseSummary; base: number }) {
  const withSnap = course.versions.filter((v) => v.snapshot);
  const [from, setFrom] = useState<number>(base);
  const fromEntry = course.versions.find((v) => v.version === from);
  const changes = fromEntry?.snapshot ? diffChapters(fromEntry.snapshot, course.chapters) : null;
  const tone = { Added: 'success', Removed: 'error', Changed: 'warning', Renamed: 'info' } as const;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Compare versions" description={`Lesson-level changes between a saved version and the current v${course.version}.`} size="lg">
      <label htmlFor="cmp-from" className="mb-1.5 block text-sm font-semibold">
        Compare from
      </label>
      <Select
        id="cmp-from"
        value={String(from)}
        onChange={(e) => setFrom(Number(e.target.value))}
        options={course.versions.map((v) => ({ value: String(v.version), label: `v${v.version} · ${v.status}${v.snapshot ? '' : ' (no saved content)'}`, disabled: !v.snapshot }))}
      />
      <div className="mt-4">
        {!withSnap.length || !changes ? (
          <p className="rounded-ctl bg-bg px-3 py-3 text-sm text-muted">v{from} has no saved content in this demo, so it cannot be compared. Pick another version.</p>
        ) : changes.length === 0 ? (
          <p className="rounded-ctl bg-bg px-3 py-3 text-sm">
            No lesson changes between v{from} and v{course.version}.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-card border border-line">
            {changes.map((c) => (
              <li key={`${c.kind}-${c.lesson.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <StatusChip tone={tone[c.kind]} size="sm">
                  {c.kind}
                </StatusChip>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{c.lesson.title}</span>
                  <span className="text-xs text-muted">
                    {' '}
                    · {LESSON_TYPE_LABEL[c.lesson.type]}
                    {c.detail ? ` · ${c.detail}` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
