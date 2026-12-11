import { Check, Database, Eye, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { SortableList } from '@/components/common/SortableList';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FormField } from '@/components/forms/FormField';
import { SearchInput } from '@/components/forms/SearchInput';
import { QuizPlayer } from '@/components/preview/LessonView';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/controls';
import { Drawer, Modal } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { allocationService } from '@/modules/allocation/service';
import { QuestionForm, blankQuestion } from '@/modules/question-bank/QuestionForm';
import { questionService, type QuestionInput } from '@/modules/question-bank/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { Question, Quiz } from '@/types';
import { QUESTION_TYPE_SHORT } from '@/types';
import type { QuestionWithUsage } from '@/types/api';
import { questionProblem } from '@/utils/course';
import { cn } from '@/utils/cn';
import { quizService } from './service';

type Settings = Pick<Quiz, 'title' | 'kind' | 'passMark' | 'timeLimit' | 'attempts' | 'shuffle' | 'showAnswers'>;

const toInput = (q: Question): QuestionInput => {
  const { id: _i, creatorId: _c, createdAt: _a, updatedAt: _u, correctRate: _r, ...rest } = q as Question & { usedIn?: number };
  delete (rest as { usedIn?: number }).usedIn;
  return rest;
};

export default function QuizBuilderPage() {
  const { quizId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const me = useCreator();
  const fromCourse = params.get('course');
  const fromLesson = params.get('lesson');
  const quizQ = useQuery(() => quizService.get(quizId), [quizId]);
  const bankQ = useQuery(() => questionService.list(), []);
  const curQ = useQuery(() => allocationService.curriculum(), []);
  const quiz = quizQ.data;
  const canQuiz = me.permissions.quizzes;

  const [ids, setIds] = useState<string[] | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sel, setSel] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<QuestionInput | null>(null);
  const [draftDirty, setDraftDirty] = useState(false);
  const [quizDirty, setQuizDirty] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [discard, setDiscard] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (quiz && ids === null) {
      setIds(quiz.questionIds);
      setSettings({ title: quiz.title, kind: quiz.kind, passMark: quiz.passMark, timeLimit: quiz.timeLimit, attempts: quiz.attempts, shuffle: quiz.shuffle, showAnswers: quiz.showAnswers });
      setSel(quiz.questionIds[0] ?? null);
    }
  }, [quiz, ids]);

  const bank = useMemo(() => bankQ.data ?? [], [bankQ.data]);
  const byId = (id: string) => bank.find((q) => q.id === id) ?? quiz?.questions.find((q) => q.id === id);

  // Load the selected question into the form.
  useEffect(() => {
    if (!quiz || sel === null) return;
    if (sel === 'new') return;
    const q = byId(sel);
    if (q && !draftDirty) setDraft(toInput(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, bankQ.data, quiz]);

  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Quizzes & Tests', to: '/quizzes' }, { label: settings?.title || quiz?.title || 'Quiz' }]);
  const anyDirty = draftDirty || quizDirty;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => anyDirty && currentLocation.pathname !== nextLocation.pathname);

  if (quizQ.error && !quiz) return <ErrorState message={quizQ.error.message} onRetry={quizQ.refetch} />;
  if (!quiz || !ids || !settings) return <Skeleton className="h-[70vh] rounded-card" />;

  const questions = ids.map((id) => byId(id)).filter(Boolean) as Question[];
  const marks = questions.reduce((n, q) => n + q.marks, 0);
  const chapterTitle = curQ.data?.chapters.find((c) => c.id === quiz.syllabusChapterId)?.title;
  const selIndex = sel && sel !== 'new' ? ids.indexOf(sel) : -1;

  const guardSwitch = (fn: () => void) => {
    if (draftDirty) setDiscard(() => fn);
    else fn();
  };

  const saveQuestion = async () => {
    if (!draft) return;
    setShowErrors(true);
    if (questionProblem(draft)) return toast.error(questionProblem(draft)!);
    setBusy(true);
    try {
      if (sel === 'new') {
        const created = await questionService.create({ ...draft, quizId: quiz.id });
        setIds((cur) => [...(cur ?? []), created.id]);
        setSel(created.id);
        toast.success(`Saved ${created.id} to the question bank and added it to this quiz`);
      } else if (sel) {
        await questionService.update(sel, draft);
        toast.success('Question saved to the question bank');
      }
      setDraftDirty(false);
      setShowErrors(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save the question.');
    } finally {
      setBusy(false);
    }
  };

  const saveQuiz = async (status: 'Draft' | 'Ready') => {
    if (draftDirty) return toast.error('Save or discard the open question first.');
    setBusy(true);
    try {
      await quizService.update(quiz.id, { ...settings, title: settings.title.trim() || 'Untitled quiz', questionIds: ids, status, courseId: fromCourse ?? undefined, lessonId: fromLesson ?? undefined });
      setQuizDirty(false);
      toast.success(status === 'Ready' ? 'Quiz saved and ready' : 'Quiz saved as draft');
      if (fromCourse && fromLesson) setTimeout(() => navigate(`/courses/${fromCourse}/build/${fromLesson}`), 0);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save the quiz.');
    } finally {
      setBusy(false);
    }
  };

  const setS = (p: Partial<Settings>) => {
    setSettings({ ...settings, ...p });
    setQuizDirty(true);
  };

  const reason = canQuiz ? null : permissionReason('quizzes');

  return (
    <>
      <PageHeader
        title={settings.title || 'Untitled quiz'}
        chip={<StatusChip status={quiz.status} />}
        subtitle={`${quiz.courseTitle ? `Lesson quiz · ${quiz.courseTitle}` : 'Standalone quiz'}${chapterTitle ? ` → ${chapterTitle}` : ''} · Class ${quiz.classNo} · ${ids.length} questions · ${marks} marks`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPreviewOpen(true)} disabledReason={questions.length ? null : 'Add a question first.'}>
              <Eye /> Preview
            </Button>
            <Button variant="secondary" loading={busy} disabledReason={reason} onClick={() => saveQuiz('Draft')}>
              Save draft
            </Button>
            <Button loading={busy} disabledReason={reason} onClick={() => saveQuiz('Ready')}>
              Save quiz
            </Button>
          </>
        }
      />
      <PermissionBanner permission="quizzes" />
      {fromCourse && fromLesson && (
        <p className="mb-4 text-sm">
          <Link to={`/courses/${fromCourse}/build/${fromLesson}`} className="font-semibold text-primary hover:underline">
            ← Back to the lesson in the builder
          </Link>
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[240px_1fr] xl:grid-cols-[250px_1fr_280px]">
        <Card className="p-2.5">
          <h2 className="sr-only">Questions</h2>
          {ids.length === 0 && <p className="px-2 py-3 text-sm text-muted">No questions yet.</p>}
          <SortableList
            items={questions}
            label={(q) => `question ${q.text}`}
            disabled={!canQuiz}
            onReorder={(next) => {
              setIds(next.map((q) => q.id));
              setQuizDirty(true);
            }}
            className="space-y-1"
            renderItem={(q, handle, i) => (
              <div className={cn('group flex items-center rounded-ctl', sel === q.id ? 'bg-primary-soft' : 'hover:bg-bg')}>
                {handle}
                <button
                  type="button"
                  onClick={() => guardSwitch(() => { setDraftDirty(false); setShowErrors(false); setSel(q.id); setDraft(toInput(q)); })}
                  aria-current={sel === q.id ? 'true' : undefined}
                  className={cn('flex-1 py-2.5 pr-1 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', sel === q.id ? 'font-semibold text-primary' : 'text-ink')}
                >
                  Q{i + 1} · {QUESTION_TYPE_SHORT[q.type]} · {q.marks}
                  {questionProblem(q) && <span className="ml-1 text-error" title={questionProblem(q) ?? ''}>!</span>}
                </button>
                {canQuiz && (
                  <Button size="icon-sm" variant="subtle" aria-label={`Remove question ${i + 1} from quiz`} className="opacity-60 group-hover:opacity-100" onClick={() => { setIds(ids.filter((x) => x !== q.id)); setQuizDirty(true); if (sel === q.id) setSel(null); }}>
                    <X />
                  </Button>
                )}
              </div>
            )}
          />
          {sel === 'new' && <p className="rounded-ctl bg-primary-soft px-3 py-2.5 text-sm font-semibold text-primary">Q{ids.length + 1} · New question</p>}
          <div className="mt-2 space-y-1 border-t border-line pt-2">
            <Button variant="ghost" className="w-full justify-start" disabledReason={reason} onClick={() => guardSwitch(() => { setDraftDirty(true); setShowErrors(false); setSel('new'); setDraft(blankQuestion(quiz.classNo, quiz.syllabusChapterId ?? '')); })}>
              <Plus /> Add question
            </Button>
            <Button variant="ghost" className="w-full justify-start" disabledReason={reason} onClick={() => setBankOpen(true)}>
              <Database /> From question bank
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          {draft && sel ? (
            <>
              <QuestionForm
                value={draft}
                idPrefix={`quiz-${sel}`}
                readOnly={!canQuiz}
                onChange={(q) => {
                  setDraft(q);
                  setDraftDirty(true);
                }}
                showErrors={showErrors}
              />
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                <div className="flex flex-wrap gap-2">
                  <StatusChip tone="info" size="sm">Difficulty: {draft.difficulty}</StatusChip>
                  <StatusChip tone="info" size="sm">Bloom: {draft.bloom}</StatusChip>
                  {draftDirty ? (
                    <StatusChip tone="warning" size="sm">Unsaved changes</StatusChip>
                  ) : (
                    <StatusChip tone="neutral" size="sm">
                      Saved to question bank <Check className="size-3" aria-hidden />
                    </StatusChip>
                  )}
                </div>
                <div className="flex gap-2">
                  {draftDirty && sel !== 'new' && (
                    <Button variant="ghost" onClick={() => { const q = byId(sel); if (q) setDraft(toInput(q)); setDraftDirty(false); setShowErrors(false); }}>
                      Discard
                    </Button>
                  )}
                  <Button onClick={saveQuestion} loading={busy} disabledReason={reason}>
                    {sel === 'new' ? 'Save and add to quiz' : 'Save question'}
                  </Button>
                </div>
              </div>
              {selIndex >= 0 && <p className="mt-2 text-xs text-muted">Editing {sel} updates it everywhere it is used ({(byId(sel) as QuestionWithUsage | undefined)?.usedIn ?? 1} quiz(zes)).</p>}
            </>
          ) : (
            <EmptyState title="Pick or add a question" description="Questions you write here are saved to your question bank." />
          )}
        </Card>

        <Card className="p-5 lg:col-span-2 xl:col-span-1">
          <h2 className="mb-4 font-heading text-[19px] font-semibold">Quiz settings</h2>
          <fieldset disabled={!canQuiz} className="space-y-4">
            <FormField label="Quiz title" required>
              <Input value={settings.title} onChange={(e) => setS({ title: e.target.value })} />
            </FormField>
            <FormField label="Type">
              <Select value={settings.kind} onChange={(e) => setS({ kind: e.target.value as Quiz['kind'] })} options={[{ value: 'practice', label: 'Practice quiz' }, { value: 'chapter-test', label: 'Chapter test' }]} />
            </FormField>
            <FormField label="Pass mark">
              <Select value={String(settings.passMark)} onChange={(e) => setS({ passMark: Number(e.target.value) })} options={[40, 50, 60, 70, 80].map((n) => ({ value: String(n), label: `${n}%` }))} />
            </FormField>
            <FormField label="Time limit">
              <Select value={settings.timeLimit} onChange={(e) => setS({ timeLimit: e.target.value as Quiz['timeLimit'] })} options={['No limit', '5 min', '10 min', '15 min', '20 min', '30 min'].map((v) => ({ value: v, label: v }))} />
            </FormField>
            <FormField label="Attempts">
              <Select value={settings.attempts} onChange={(e) => setS({ attempts: e.target.value as Quiz['attempts'] })} options={['Unlimited', '1', '2', '3'].map((v) => ({ value: v, label: v }))} />
            </FormField>
            <div className="flex flex-col gap-3">
              <Switch label="Shuffle questions" checked={settings.shuffle} onCheckedChange={(v) => setS({ shuffle: v })} />
              <Switch label="Show answers after submit" checked={settings.showAnswers} onCheckedChange={(v) => setS({ showAnswers: v })} />
            </div>
          </fieldset>
          <p className="mt-4 rounded-ctl bg-bg px-3 py-3 text-[13px] text-muted">Formal exams and exam scheduling are configured by Super Admin and schools.</p>
        </Card>
      </div>

      <BankPicker
        open={bankOpen}
        onOpenChange={setBankOpen}
        bank={bank}
        classNo={quiz.classNo}
        chapters={curQ.data?.chapters ?? []}
        exclude={ids}
        onAdd={(picked) => {
          setIds([...ids, ...picked]);
          setQuizDirty(true);
          toast.success(`Added ${picked.length} question(s). Save the quiz to keep them.`);
        }}
      />
      <Modal open={previewOpen} onOpenChange={setPreviewOpen} title={`Preview: ${settings.title}`} description="Preview only. Answers are not recorded." size="lg">
        <QuizPlayer questions={questions} passMark={settings.passMark} xp={curQ.data?.xpRules.quiz ?? 20} primary={quiz.classNo <= 8} />
      </Modal>
      <ConfirmDialog
        open={!!discard}
        onOpenChange={(o) => !o && setDiscard(null)}
        destructive
        title="Discard unsaved question?"
        confirmLabel="Discard changes"
        description="The open question has changes that are not saved to the question bank."
        onConfirm={() => {
          setDraftDirty(false);
          discard?.();
          setDiscard(null);
        }}
      />
      <Modal
        open={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.reset?.()}
        title="Leave without saving?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>
              Stay
            </Button>
            <Button variant="destructive" onClick={() => blocker.proceed?.()}>
              Leave without saving
            </Button>
          </>
        }
      >
        <p className="text-sm">You have unsaved changes in this quiz.</p>
      </Modal>
    </>
  );
}

function BankPicker({ open, onOpenChange, bank, classNo, chapters, exclude, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; bank: QuestionWithUsage[]; classNo: number; chapters: { id: string; classNo: number; number: number; title: string }[]; exclude: string[]; onAdd: (ids: string[]) => void }) {
  const [q, setQ] = useState('');
  const [chapter, setChapter] = useState('all');
  const [type, setType] = useState('all');
  const [diff, setDiff] = useState('all');
  const [sel, setSel] = useState<string[]>([]);
  const list = bank.filter(
    (x) =>
      x.classNo === classNo &&
      !exclude.includes(x.id) &&
      (chapter === 'all' || x.syllabusChapterId === chapter) &&
      (type === 'all' || x.type === type) &&
      (diff === 'all' || x.difficulty === diff) &&
      (!q || x.text.toLowerCase().includes(q.toLowerCase()) || x.id.toLowerCase() === q.toLowerCase()),
  );
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) setSel([]);
        onOpenChange(o);
      }}
      title="Add from question bank"
      description={`Class ${classNo} questions not already in this quiz`}
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!sel.length}
            onClick={() => {
              onAdd(sel);
              setSel([]);
              onOpenChange(false);
            }}
          >
            Add {sel.length || ''} question{sel.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="mb-3 grid gap-2 sm:grid-cols-2">
        <SearchInput label="Search questions" value={q} onChange={setQ} className="sm:col-span-2" />
        <Select aria-label="Chapter" value={chapter} onChange={(e) => setChapter(e.target.value)} options={[{ value: 'all', label: 'All chapters' }, ...chapters.filter((c) => c.classNo === classNo).map((c) => ({ value: c.id, label: `${c.number}. ${c.title}` }))]} />
        <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: 'all', label: 'All types' }, ...Object.entries(QUESTION_TYPE_SHORT).map(([v, l]) => ({ value: v, label: l }))]} />
        <Select aria-label="Difficulty" value={diff} onChange={(e) => setDiff(e.target.value)} options={[{ value: 'all', label: 'All difficulties' }, ...['Easy', 'Medium', 'Hard'].map((v) => ({ value: v, label: v }))]} />
      </div>
      {list.length === 0 ? (
        <EmptyState title="No matching questions" />
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line">
          {list.map((x) => (
            <li key={x.id} className="flex items-start gap-3 px-3 py-2.5">
              <Checkbox aria-label={`Select ${x.id}`} checked={sel.includes(x.id)} onCheckedChange={(v) => setSel(v ? [...sel, x.id] : sel.filter((s) => s !== x.id))} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block">{x.text}</span>
                <span className="text-xs text-muted">
                  {x.id} · {QUESTION_TYPE_SHORT[x.type]} · {x.marks} mark{x.marks > 1 ? 's' : ''} · used in {x.usedIn}
                </span>
              </span>
              <StatusChip status={x.difficulty} size="sm" />
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
