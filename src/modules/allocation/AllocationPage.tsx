import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryView } from '@/components/common/States';
import { ChipToggleGroup } from '@/components/forms/ChipToggleGroup';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import { PERMISSION_LABELS, type PermissionKey } from '@/types';
import { cn } from '@/utils/cn';
import { allocationService } from './service';

export default function AllocationPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'My Allocation' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const [cls, setCls] = useUrlParam('class', String(me.classes.includes(4) ? 4 : (me.classes[0] ?? '')));
  const [requestOpen, setRequestOpen] = useState(false);
  const cur = useQuery(() => allocationService.curriculum(), []);
  const courses = useQuery(() => courseService.list(), []);
  const selected = Number(cls);

  return (
    <>
      <PageHeader title="My Allocation" subtitle="The curriculum Super Admin assigned to you. You can author lessons only inside it." />
      <div className="mb-4 flex flex-col gap-3 rounded-card bg-primary-soft px-4 py-3 text-sm text-ink sm:flex-row sm:items-center">
        <Lock className="hidden size-4 shrink-0 text-primary sm:block" aria-hidden />
        <p className="flex-1">
          Board, classes and subjects are set by Super Admin. To change them, use <strong>Request change</strong>; the request goes to Super Admin.
        </p>
        <Button variant="secondary" size="sm" onClick={() => setRequestOpen(true)}>
          Request change
        </Button>
      </div>
      <QueryView q={cur} skeleton={<Skeleton className="h-80 rounded-card" />}>
        {(c) => {
          const chapters = c.chapters.filter((x) => x.classNo === selected);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: 'Board', value: me.board },
                  { label: 'Syllabus version', value: `${c.syllabusVersion} (${c.syllabusStatus.toLowerCase()})` },
                  { label: 'Subject', value: me.subject },
                  { label: 'Classes', value: me.classes.join(', ') },
                ].map((x) => (
                  <Card key={x.label} className="p-4 md:p-5">
                    <p className="text-xs text-muted">{x.label}</p>
                    <p className="mt-1.5 text-[17px] font-semibold text-ink">{x.value}</p>
                  </Card>
                ))}
              </div>
              <Card className="p-5">
                <h2 className="font-heading text-[17px] font-semibold">My permissions</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {(Object.keys(PERMISSION_LABELS) as PermissionKey[]).map((k) => {
                    const on = me.permissions[k];
                    return (
                      <li
                        key={k}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium',
                          on ? 'bg-primary text-white' : 'border border-line bg-bg text-[#8D98AE]',
                        )}
                      >
                        {on ? <Check className="size-4" aria-hidden /> : <Lock className="size-3.5" aria-hidden />}
                        {PERMISSION_LABELS[k]}
                        {!on && <span>({k === 'publishDirectly' ? 'review required' : 'not granted'})</span>}
                        <span className="sr-only">{on ? 'granted' : 'not granted'}</span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
              <div className="grid gap-4 md:grid-cols-[220px_1fr]">
                <Card className="p-2">
                  <nav aria-label="Classes">
                    <ul className="flex gap-1 overflow-x-auto md:flex-col">
                      {me.classes.map((n) => {
                        const count = c.chapters.filter((x) => x.classNo === n).length;
                        const active = n === selected;
                        return (
                          <li key={n} className="shrink-0">
                            <button
                              type="button"
                              aria-current={active ? 'true' : undefined}
                              onClick={() => setCls(String(n))}
                              className={cn(
                                'flex w-full items-center justify-between gap-4 rounded-ctl px-3 py-2.5 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                                active ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-bg',
                              )}
                            >
                              Class {n} <span className={cn('text-sm', active ? 'text-primary' : 'text-muted')}>{count} ch</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </nav>
                </Card>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <caption className="sr-only">Chapters for Class {selected} from the approved syllabus</caption>
                      <thead>
                        <tr className="border-b border-line bg-[#F8FAFD] text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                          <th scope="col" className="px-4 py-3">Chapter (Class {selected}, from approved syllabus)</th>
                          <th scope="col" className="px-4 py-3">Linked course</th>
                          <th scope="col" className="px-4 py-3">Lessons</th>
                          <th scope="col" className="px-4 py-3">Status</th>
                          <th scope="col" className="px-4 py-3"><span className="sr-only">Action</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {courses.loading && !courses.data ? (
                          <tr>
                            <td colSpan={5} className="p-4">
                              <Skeleton className="h-40" />
                            </td>
                          </tr>
                        ) : (
                          chapters.map((ch) => {
                            const linked = (courses.data ?? []).filter((x) => x.syllabusChapterId === ch.id);
                            const first = linked[0];
                            return (
                              <tr key={ch.id} className="border-b border-line last:border-0">
                                <td className="px-4 py-3.5 font-semibold text-ink">
                                  {ch.number}. {ch.title}
                                </td>
                                <td className="px-4 py-3.5">{first ? `${first.title}${linked.length > 1 ? ` +${linked.length - 1}` : ''}` : '—'}</td>
                                <td className="px-4 py-3.5">{linked.reduce((n, x) => n + x.lessonCount, 0)}</td>
                                <td className="px-4 py-3.5">
                                  <StatusChip status={first ? (first.status === 'Submitted' ? 'In review' : first.status) : 'Not started'} size="sm" />
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  {first ? (
                                    <Button variant="link" onClick={() => navigate(`/courses/${first.id}/build`)}>
                                      Open
                                    </Button>
                                  ) : me.permissions.createCourses ? (
                                    <Button variant="link" onClick={() => navigate(`/courses?new=1&class=${selected}&chapter=${ch.id}`)}>
                                      Start course
                                    </Button>
                                  ) : (
                                    <Button variant="link" disabledReason="Create courses is not granted for your account.">
                                      Start course
                                    </Button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          );
        }}
      </QueryView>
      <RequestChangeModal open={requestOpen} onOpenChange={setRequestOpen} />
    </>
  );
}

const schema = z
  .object({
    classes: z.array(z.number()),
    subjects: z.array(z.string()),
    reason: z.string().trim().min(10, 'Tell Super Admin why, in at least 10 characters.'),
  })
  .refine((v) => v.classes.length + v.subjects.length > 0, { message: 'Pick at least one class or subject.', path: ['classes'] });
type Values = z.infer<typeof schema>;

function RequestChangeModal({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const me = useCreator();
  const { control, register, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { classes: [], subjects: [], reason: '' } });
  const close = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };
  const submit = handleSubmit(async (v) => {
    try {
      await allocationService.requestChange(v);
      toast.success('Request sent to Super Admin (simulated)');
      close(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not send the request.');
    }
  });
  const otherClasses = Array.from({ length: 12 }, (_, i) => i + 1);
  const subjects = ['Mathematics', 'Science', 'English', 'Environmental Studies', 'Social Science'];
  return (
    <Modal
      open={open}
      onOpenChange={close}
      title="Request an allocation change"
      description="Super Admin reviews the request. Your current allocation stays the same until they change it."
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={formState.isSubmitting}>
            Send request
          </Button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={submit}>
        <div>
          <p className="mb-2 text-sm font-semibold">Classes wanted</p>
          <Controller
            control={control}
            name="classes"
            render={({ field }) => (
              <ChipToggleGroup
                ariaLabel="Classes wanted"
                multiple
                value={field.value}
                onChange={field.onChange}
                options={otherClasses.map((n) => ({ value: n, label: String(n), disabledReason: me.classes.includes(n) ? 'Already in your allocation' : undefined }))}
              />
            )}
          />
          {formState.errors.classes && (
            <p className="mt-1.5 text-xs font-medium text-error" role="alert">
              {formState.errors.classes.message}
            </p>
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Subjects wanted</p>
          <Controller
            control={control}
            name="subjects"
            render={({ field }) => (
              <ChipToggleGroup
                ariaLabel="Subjects wanted"
                multiple
                value={field.value}
                onChange={field.onChange}
                options={subjects.map((s) => ({ value: s, label: s, disabledReason: s === me.subject ? 'Already in your allocation' : undefined }))}
              />
            )}
          />
        </div>
        <FormField label="Reason" required error={formState.errors.reason?.message}>
          <Textarea {...register('reason')} placeholder="e.g. I wrote Class 6 fractions material last year and can extend the series." />
        </FormField>
      </form>
    </Modal>
  );
}
