import type { ColumnDef } from '@tanstack/react-table';
import { ChevronRight, Eye, FlaskConical, History, MessageSquare, MoreHorizontal, Undo2 } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FormField } from '@/components/forms/FormField';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { demoConfig } from '@/config';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { SubmissionListItem } from '@/types/api';
import { formatDate, plural } from '@/utils/format';
import { reviewService } from './service';

const LIFECYCLE = ['Draft', 'Submitted', 'In review', 'Changes requested or Published'];
const inReview = (s: SubmissionListItem) => s.status === 'In review' || s.status === 'Submitted';

export default function ReviewsPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Reviews & Publishing' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const subs = useQuery(() => reviewService.list(), []);
  const [tab, setTab] = useUrlParam('tab', 'all');
  const [withdraw, setWithdraw] = useState<SubmissionListItem | null>(null);
  const all = useMemo(() => [...(subs.data ?? [])].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)), [subs.data]);
  const match = (s: SubmissionListItem) =>
    tab === 'all' || (tab === 'review' ? inReview(s) : tab === 'changes' ? s.status === 'Changes requested' : tab === 'published' ? s.status === 'Published' || s.status === 'Approved' : s.status === 'Withdrawn');
  const list = all.filter(match);
  const showDev = demoConfig.showDevTools();

  const columns = useMemo<ColumnDef<SubmissionListItem, unknown>[]>(
    () => [
      {
        id: 'course',
        accessorKey: 'courseTitle',
        header: 'Course',
        cell: ({ row: { original: s } }) => (
          <span>
            <span className="block font-semibold">{s.courseTitle}</span>
            <span className="text-xs text-muted">
              {s.id} · Class {s.classNo}
            </span>
          </span>
        ),
      },
      { id: 'version', accessorKey: 'version', header: 'Version', cell: ({ getValue }) => `v${getValue() as number}` },
      { id: 'submittedAt', accessorKey: 'submittedAt', header: 'Submitted', cell: ({ getValue }) => formatDate(getValue() as string) },
      { id: 'reviewer', accessorKey: 'reviewerName', header: 'Reviewer' },
      {
        id: 'status',
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row: { original: s } }) => (
          <span className="flex flex-col items-start gap-0.5">
            <StatusChip status={s.status} size="sm" />
            {s.status === 'Changes requested' && <span className="text-xs text-muted">{plural(s.comments.filter((c) => c.status === 'Open').length, 'open comment')}</span>}
          </span>
        ),
      },
      {
        id: 'actions',
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: s } }) => (
          <span className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {s.status === 'Changes requested' ? (
              <Button size="sm" variant="secondary" onClick={() => navigate(`/reviews/${s.id}`)}>
                Open feedback
              </Button>
            ) : s.status === 'Published' && s.liveVersion === s.version ? (
              <Button size="sm" variant="secondary" onClick={() => navigate(`/courses/${s.courseId}/preview`)}>
                View live
              </Button>
            ) : null}
            <Menu>
              <MenuTrigger asChild>
                <Button size="icon-sm" variant="subtle" aria-label={`More actions for ${s.courseTitle} v${s.version}`}>
                  <MoreHorizontal />
                </Button>
              </MenuTrigger>
              <MenuContent>
                <MenuItem icon={<MessageSquare />} onSelect={() => navigate(`/reviews/${s.id}`)}>
                  Open submission
                </MenuItem>
                <MenuItem icon={<History />} onSelect={() => navigate(`/reviews/${s.id}#history`)}>
                  Version history
                </MenuItem>
                {s.liveVersion && (
                  <MenuItem icon={<Eye />} onSelect={() => navigate(`/courses/${s.courseId}/preview`)}>
                    View live version
                  </MenuItem>
                )}
                <MenuItem icon={<Undo2 />} destructive disabledReason={inReview(s) && s.courseStatus && ['Submitted', 'In review'].includes(s.courseStatus) ? null : 'Only a submission in review can be withdrawn.'} onSelect={() => setWithdraw(s)}>
                  Withdraw
                </MenuItem>
              </MenuContent>
            </Menu>
          </span>
        ),
      },
    ],
    [navigate],
  );

  return (
    <>
      <PageHeader title="Reviews & Publishing" subtitle="Track what you sent to Super Admin, read feedback and fix it." />
      <Card className="mb-4 p-4">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="Review lifecycle">
          {LIFECYCLE.map((step, i) => (
            <Fragment key={step}>
              <li className="rounded-full bg-bg px-3 py-1.5 font-semibold text-ink">{step}</li>
              {i < LIFECYCLE.length - 1 && <ChevronRight className="size-4 text-muted" aria-hidden />}
            </Fragment>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-muted">
          {me.permissions.publishDirectly
            ? 'Direct publishing is on for your account: approved checks publish immediately.'
            : 'Direct publishing is off for your account. Every version is reviewed by Super Admin before it goes live. A submitted version is locked until a decision.'}
        </p>
      </Card>
      <Tabs
        ariaLabel="Submission filters"
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'all', label: 'All', count: all.length },
          { value: 'review', label: 'In review', count: all.filter(inReview).length },
          { value: 'changes', label: 'Changes requested', count: all.filter((s) => s.status === 'Changes requested').length },
          { value: 'published', label: 'Published', count: all.filter((s) => s.status === 'Published' || s.status === 'Approved').length },
          { value: 'withdrawn', label: 'Withdrawn', count: all.filter((s) => s.status === 'Withdrawn').length },
        ]}
      />
      <Card className="overflow-hidden">
        {subs.error && !subs.data ? (
          <ErrorState message={subs.error.message} onRetry={subs.refetch} />
        ) : (
          <DataTable
            caption="Submissions"
            data={list}
            loading={subs.loading && !subs.data}
            columns={columns}
            getRowId={(s) => s.id}
            onRowClick={(s) => navigate(`/reviews/${s.id}`)}
            empty={all.length ? <EmptyState title="Nothing here" description="No submissions in this tab." /> : <EmptyState title="No submissions yet" description="When a course is ready, use Submit for review in the builder." />}
            mobileCard={(s) => (
              <div>
                <p className="font-semibold">
                  {s.courseTitle} v{s.version}
                </p>
                <p className="text-xs text-muted">
                  {s.id} · Submitted {formatDate(s.submittedAt)} · {s.reviewerName}
                </p>
                <StatusChip status={s.status} size="sm" className="mt-1.5" />
              </div>
            )}
          />
        )}
      </Card>

      {showDev && <SimulateDecision pending={all.filter(inReview)} />}

      <ConfirmDialog
        open={!!withdraw}
        onOpenChange={(o) => !o && setWithdraw(null)}
        destructive
        title="Withdraw from review?"
        confirmLabel="Withdraw submission"
        description={
          <>
            <strong>
              {withdraw?.courseTitle} v{withdraw?.version}
            </strong>{' '}
            ({withdraw?.id}) goes back to Draft so you can edit it. You will need to submit again.
          </>
        }
        onConfirm={async () => {
          try {
            await courseService.withdraw(withdraw!.courseId);
            toast.success(`Withdrew ${withdraw!.courseTitle} v${withdraw!.version}`);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not withdraw.');
          }
        }}
      />
    </>
  );
}

/** Dev-only stand-in for the Super Admin portal so testers can finish the review loop. */
function SimulateDecision({ pending }: { pending: SubmissionListItem[] }) {
  const [id, setId] = useState('');
  const [reason, setReason] = useState('Please fix the comments below and resubmit.');
  const [comment, setComment] = useState('Lesson 1: add a worked example before the practice questions.');
  const [busy, setBusy] = useState<'approve' | 'changes' | null>(null);
  const target = pending.find((p) => p.id === id) ?? pending[0];
  const run = async (decision: 'approve' | 'changes') => {
    if (!target) return;
    setBusy(decision);
    try {
      await reviewService.simulateDecision(target.id, decision, decision === 'changes' ? reason : undefined, decision === 'changes' ? comment.split('\n').filter((l) => l.trim()) : undefined);
      toast.success(decision === 'approve' ? `Simulated approval: ${target.courseTitle} v${target.version} published` : `Simulated: changes requested on ${target.courseTitle} v${target.version}`);
      setId('');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Simulation failed.');
    } finally {
      setBusy(null);
    }
  };
  return (
    <details className="mt-6 rounded-card border-2 border-dashed border-accent/60 bg-[#FFFBF2] p-4">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-warning">
        <FlaskConical className="size-4" aria-hidden /> Dev only · Simulate review decision
      </summary>
      <p className="mt-2 text-[13px] text-muted">Stands in for the Super Admin portal in this demo. Not part of the Content Creator product.</p>
      {pending.length === 0 ? (
        <p className="mt-3 text-sm">No submissions are in review. Submit a course from the builder first.</p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <FormField label="Submission" htmlFor="sim-sub">
            <Select id="sim-sub" value={target?.id ?? ''} onChange={(e) => setId(e.target.value)} options={pending.map((p) => ({ value: p.id, label: `${p.id} · ${p.courseTitle} v${p.version}` }))} />
          </FormField>
          <FormField label="Reason (for changes requested)" htmlFor="sim-reason">
            <Textarea id="sim-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <FormField label="Reviewer comments, one per line" htmlFor="sim-comments" className="md:col-span-2">
            <Textarea id="sim-comments" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button variant="secondary" loading={busy === 'approve'} onClick={() => run('approve')}>
              Simulate approve and publish
            </Button>
            <Button variant="destructive-outline" loading={busy === 'changes'} disabledReason={reason.trim() ? null : 'Add a reason first.'} onClick={() => run('changes')}>
              Simulate request changes
            </Button>
          </div>
        </div>
      )}
    </details>
  );
}
