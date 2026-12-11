import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Database, FilePen, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FormField } from '@/components/forms/FormField';
import { SearchInput } from '@/components/forms/SearchInput';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { allocationService } from '@/modules/allocation/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { SyllabusChapter } from '@/types';
import type { QuizSummary } from '@/types/api';
import { relativeTime } from '@/utils/format';
import { quizService } from './service';

const KIND_LABEL = { practice: 'Practice quiz', 'chapter-test': 'Chapter test' } as const;

export default function QuizzesPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Quizzes & Tests' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useUrlParam('tab', 'all');
  const [q, setQ] = useUrlParam('q', '', { replace: true });
  const quizzes = useQuery(() => quizService.list(), []);
  const cur = useQuery(() => allocationService.curriculum(), []);
  const [del, setDel] = useState<QuizSummary | null>(null);
  const canQuiz = me.permissions.quizzes;
  const newOpen = params.get('new') === '1';
  const setNewOpen = (o: boolean) => {
    const next = new URLSearchParams(params);
    if (o) next.set('new', '1');
    else next.delete('new');
    setParams(next, { replace: true });
  };

  const all = quizzes.data ?? [];
  const list = all.filter(
    (z) =>
      (tab === 'all' || (tab === 'ready' ? z.status === 'Ready' : tab === 'draft' ? z.status === 'Draft' : z.kind === 'chapter-test')) &&
      (!q || z.title.toLowerCase().includes(q.toLowerCase()) || z.id.toLowerCase().includes(q.toLowerCase())),
  );
  const chapterName = (id?: string) => {
    const c = cur.data?.chapters.find((x) => x.id === id);
    return c ? `${c.number}. ${c.title}` : '—';
  };

  const columns = useMemo<ColumnDef<QuizSummary, unknown>[]>(
    () => [
      {
        id: 'title',
        accessorKey: 'title',
        header: 'Quiz',
        cell: ({ row: { original: z } }) => (
          <span>
            <span className="block font-semibold">{z.title}</span>
            <span className="text-xs text-muted">{z.id}</span>
          </span>
        ),
      },
      { id: 'kind', accessorFn: (z) => KIND_LABEL[z.kind], header: 'Type' },
      { id: 'class', accessorKey: 'classNo', header: 'Class', cell: ({ getValue }) => `Class ${getValue() as number}` },
      { id: 'questions', accessorFn: (z) => z.questionIds.length, header: 'Questions', cell: ({ row: { original: z } }) => `${z.questionIds.length} · ${z.marks} marks` },
      { id: 'course', accessorFn: (z) => z.courseTitle ?? '', header: 'Used in', cell: ({ row: { original: z } }) => z.courseTitle ?? <span className="text-muted">Standalone</span> },
      { id: 'status', accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusChip status={getValue() as string} size="sm" /> },
      { id: 'updatedAt', accessorKey: 'updatedAt', header: 'Updated', cell: ({ getValue }) => relativeTime(getValue() as string) },
      {
        id: 'actions',
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: z } }) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu>
              <MenuTrigger asChild>
                <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${z.title}`}>
                  <MoreHorizontal />
                </Button>
              </MenuTrigger>
              <MenuContent>
                <MenuItem icon={<FilePen />} onSelect={() => navigate(`/quizzes/${z.id}`)}>
                  Open
                </MenuItem>
                <MenuItem icon={<Trash2 />} destructive disabledReason={canQuiz ? null : permissionReason('quizzes')} onSelect={() => setDel(z)}>
                  Delete
                </MenuItem>
              </MenuContent>
            </Menu>
          </span>
        ),
      },
    ],
    [navigate, canQuiz],
  );

  return (
    <>
      <PageHeader
        title="Quizzes & Tests"
        subtitle="Practice quizzes and chapter tests for your lessons. Questions are saved to your question bank."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/question-bank')}>
              <Database /> Question bank
            </Button>
            <Button disabledReason={canQuiz ? null : permissionReason('quizzes')} onClick={() => setNewOpen(true)}>
              <Plus /> New quiz
            </Button>
          </>
        }
      />
      <PermissionBanner permission="quizzes" />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <Tabs
          ariaLabel="Quiz filters"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'All', count: all.length },
            { value: 'ready', label: 'Ready', count: all.filter((z) => z.status === 'Ready').length },
            { value: 'draft', label: 'Draft', count: all.filter((z) => z.status === 'Draft').length },
            { value: 'test', label: 'Chapter tests', count: all.filter((z) => z.kind === 'chapter-test').length },
          ]}
        />
        <SearchInput label="Search quizzes" placeholder="Search by title or ID" value={q} onChange={setQ} className="md:w-72" />
      </div>
      <Card className="overflow-hidden">
        {quizzes.error && !quizzes.data ? (
          <ErrorState message={quizzes.error.message} onRetry={quizzes.refetch} />
        ) : (
          <DataTable
            caption="Quizzes and tests"
            data={list}
            loading={quizzes.loading && !quizzes.data}
            columns={columns}
            getRowId={(z) => z.id}
            onRowClick={(z) => navigate(`/quizzes/${z.id}`)}
            initialSort={[{ id: 'updatedAt', desc: true }]}
            empty={
              all.length === 0 ? (
                <EmptyState title="No quizzes yet" description="Create a practice quiz or chapter test, then add questions." action={canQuiz ? <Button onClick={() => setNewOpen(true)}>New quiz</Button> : undefined} />
              ) : (
                <EmptyState title="No quizzes match" description="Try another tab or search." />
              )
            }
            mobileCard={(z) => (
              <div>
                <p className="font-semibold">{z.title}</p>
                <p className="text-xs text-muted">
                  {KIND_LABEL[z.kind]} · Class {z.classNo} · {z.questionIds.length} questions · {chapterName(z.syllabusChapterId)}
                </p>
                <StatusChip status={z.status} size="sm" className="mt-1.5" />
              </div>
            )}
          />
        )}
      </Card>
      <p className="mt-3 text-[13px] text-muted">Formal exams and exam scheduling are configured by Super Admin and schools, not here.</p>

      <NewQuizModal
        open={newOpen}
        onOpenChange={setNewOpen}
        classes={me.classes}
        chapters={cur.data?.chapters ?? []}
        onCreated={(id) => navigate(`/quizzes/${id}`)}
      />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        destructive
        title="Delete quiz?"
        confirmLabel="Delete quiz"
        description={
          <>
            <strong>{del?.title}</strong> ({del?.id}) will be deleted{del?.courseTitle ? ` and detached from ${del.courseTitle}` : ''}. Its questions stay in your question bank.
          </>
        }
        onConfirm={async () => {
          try {
            await quizService.remove(del!.id);
            toast.success(`Deleted ${del!.title}`);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not delete.');
          }
        }}
      />
    </>
  );
}

const schema = z.object({
  title: z.string().trim().min(3, 'Give the quiz a title of at least 3 characters.').max(80, 'Keep the title under 80 characters.'),
  classNo: z.coerce.number(),
  syllabusChapterId: z.string().min(1, 'Choose a chapter.'),
  kind: z.enum(['practice', 'chapter-test']),
});
type Form = z.infer<typeof schema>;

function NewQuizModal({ open, onOpenChange, classes, chapters, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; classes: number[]; chapters: SyllabusChapter[]; onCreated: (id: string) => void }) {
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { title: '', classNo: classes[0] ?? 1, syllabusChapterId: '', kind: 'practice' } });
  const classNo = Number(form.watch('classNo'));
  useEffect(() => {
    if (open) form.reset({ title: '', classNo: classes[0] ?? 1, syllabusChapterId: '', kind: 'practice' });
  }, [open, classes, form]);
  const submit = form.handleSubmit(async (v) => {
    try {
      const z = await quizService.create(v);
      toast.success(`Created ${z.title}`);
      onOpenChange(false);
      onCreated(z.id);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not create the quiz.');
    }
  });
  const err = form.formState.errors;
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New quiz"
      description="You can add questions on the next screen."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="new-quiz-form" loading={form.formState.isSubmitting}>
            Create quiz
          </Button>
        </>
      }
    >
      <form id="new-quiz-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormField label="Quiz title" required error={err.title?.message} htmlFor="nq-title">
          <Input id="nq-title" placeholder="e.g. Fractions practice quiz" {...form.register('title')} aria-invalid={!!err.title} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Class" htmlFor="nq-class">
            <Select id="nq-class" {...form.register('classNo', { onChange: () => form.setValue('syllabusChapterId', '') })} options={classes.map((n) => ({ value: String(n), label: `Class ${n}` }))} />
          </FormField>
          <FormField label="Type" htmlFor="nq-kind">
            <Select id="nq-kind" {...form.register('kind')} options={[{ value: 'practice', label: 'Practice quiz' }, { value: 'chapter-test', label: 'Chapter test' }]} />
          </FormField>
        </div>
        <FormField label="Syllabus chapter" required error={err.syllabusChapterId?.message} htmlFor="nq-chapter">
          <Select
            id="nq-chapter"
            {...form.register('syllabusChapterId')}
            aria-invalid={!!err.syllabusChapterId}
            options={[{ value: '', label: 'Choose a chapter' }, ...chapters.filter((c) => c.classNo === classNo).map((c) => ({ value: c.id, label: `${c.number}. ${c.title}` }))]}
          />
        </FormField>
      </form>
    </Modal>
  );
}
