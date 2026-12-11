import { AlertTriangle, CheckCircle2, Lock, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import type { CourseChapter } from '@/types';
import { preSubmitChecks, type ContentLookup } from '@/utils/course';
import { cn } from '@/utils/cn';

export function SubmitForReviewModal({
  open,
  onOpenChange,
  courseId,
  courseTitle,
  version,
  chapters,
  ctx,
  publishDirectly,
  beforeSubmit,
  onSubmitted,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseId: string;
  courseTitle: string;
  version: number;
  chapters: CourseChapter[];
  ctx: ContentLookup;
  publishDirectly: boolean;
  beforeSubmit: () => Promise<unknown>;
  onSubmitted: (submissionId: string) => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const checks = preSubmitChecks({ chapters }, ctx);
  const blocking = checks.filter((c) => c.blocking && !c.ok);
  const v = version === 0 ? 1 : version;
  const verb = publishDirectly ? 'Publish' : 'Submit';
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !busy && onOpenChange(o)}
      title={publishDirectly ? 'Publish course' : 'Submit for review'}
      description={`${courseTitle} · version ${v}`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabledReason={blocking.length ? `Fix ${blocking.length} blocking check${blocking.length > 1 ? 's' : ''} first.` : null}
            onClick={async () => {
              setBusy(true);
              try {
                await beforeSubmit();
                const res = await courseService.submit(courseId, note.trim());
                toast.success(publishDirectly ? `${courseTitle} v${res.submission.version} published` : `${courseTitle} v${res.submission.version} sent to Super Admin (simulated)`);
                onOpenChange(false);
                setNote('');
                onSubmitted(res.submission.id);
              } catch (e) {
                toast.error(e instanceof ApiError ? e.message : 'Could not submit.');
              } finally {
                setBusy(false);
              }
            }}
          >
            {verb} version {v}
          </Button>
        </>
      }
    >
      <h3 className="mb-2 text-sm font-semibold">Pre-submit checks</h3>
      <ul className="space-y-2">
        {checks.map((c) => {
          const Icon = c.ok ? CheckCircle2 : c.blocking ? XCircle : AlertTriangle;
          return (
            <li key={c.id} className={cn('flex items-start gap-3 rounded-ctl border px-3 py-2.5', c.ok ? 'border-line' : c.blocking ? 'border-error/30 bg-error-soft' : 'border-warning/30 bg-warning-soft')}>
              <Icon className={cn('mt-0.5 size-[18px] shrink-0', c.ok ? 'text-success' : c.blocking ? 'text-error' : 'text-warning')} aria-hidden />
              <span className="text-sm">
                <span className="font-medium text-ink">{c.label}</span>
                <span className="sr-only">{c.ok ? ': passed' : c.blocking ? ': failing, blocks submit' : ': warning only'}</span>
                {c.detail && <span className={cn('block text-xs', c.blocking ? 'text-error' : 'text-warning')}>{c.detail}</span>}
                {!c.ok && !c.blocking && <span className="block text-xs font-semibold text-warning">Recommended only. Does not block.</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <FormField label="Note to reviewer" className="mt-5" hint="Optional. What changed since the last version?">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Fixed the captions on the pizza video and added chapter 3." />
      </FormField>
      <p className="mt-4 flex items-start gap-2 rounded-ctl bg-info-soft px-3 py-2.5 text-sm text-info">
        <Lock className="mt-0.5 size-4 shrink-0" />
        {publishDirectly
          ? 'Your account can publish directly. The version goes live and becomes available for product packages.'
          : `Version ${v} is locked while Super Admin reviews it. You can withdraw it to edit again.`}
      </p>
    </Modal>
  );
}
