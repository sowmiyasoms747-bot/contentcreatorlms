import { AlertTriangle, Eye, Info, Lock, MessageSquareWarning, PanelLeftClose, PanelLeftOpen, Pencil, Send, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LessonTypeIcon } from '@/components/common/LessonTypeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FormField } from '@/components/forms/FormField';
import { LessonView } from '@/components/preview/LessonView';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { useCreator } from '@/hooks/useCreator';
import { useIsPhone, useIsTablet } from '@/hooks/useMediaQuery';
import { useQuery } from '@/hooks/useQuery';
import { allocationService } from '@/modules/allocation/service';
import { courseService } from '@/modules/courses/service';
import { gameService } from '@/modules/games/service';
import { mediaService } from '@/modules/media/service';
import { questionService } from '@/modules/question-bank/service';
import { quizService } from '@/modules/quizzes/service';
import { SubmitForReviewModal } from '@/modules/reviews/SubmitForReviewModal';
import { settingsService } from '@/modules/settings/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import { useSession } from '@/store/session';
import type { Lesson, LessonType } from '@/types';
import { formatGap, isEditable, journeyGaps, LESSON_TYPE_LABEL, type ContentLookup } from '@/utils/course';
import { formatTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { ADDABLE, Outline } from './Outline';
import { tempId, useCourseDraft } from './useCourseDraft';
import { GameLessonPanel } from './editors/GameLessonPanel';
import { QuizLessonPanel } from './editors/QuizLessonPanel';
import { ResourceEditor } from './editors/ResourceEditor';
import { TheoryEditor } from './editors/TheoryEditor';
import { VideoEditor } from './editors/VideoEditor';

const DEFAULT_TITLES: Record<LessonType, string> = {
  theory: 'New theory lesson',
  video: 'New video lesson',
  resource: 'New resource',
  game: 'Practice game',
  quiz: 'Quiz',
};

export default function BuilderPage() {
  const { courseId = '', lessonId } = useParams();
  const navigate = useNavigate();
  const me = useCreator();
  const isPhone = useIsPhone();
  const isTablet = useIsTablet();
  const courseQ = useQuery(() => courseService.get(courseId), [courseId]);
  const gamesQ = useQuery(() => gameService.list(), []);
  const quizzesQ = useQuery(() => quizService.list(), []);
  const questionsQ = useQuery(() => questionService.list(), []);
  const mediaQ = useQuery(() => mediaService.list(), []);
  const prefsQ = useQuery(() => settingsService.preferences(), []);
  const curQ = useQuery(() => allocationService.curriculum(), []);
  const course = courseQ.data;
  const autosaveMs = (prefsQ.data?.editor.autosaveSeconds ?? 2) * 1000;
  const draft = useCourseDraft(course, autosaveMs, lessonId);
  const chapters = useMemo(() => draft.chapters ?? course?.chapters ?? [], [draft.chapters, course]);
  const ctx: ContentLookup = useMemo(
    () => ({ games: gamesQ.data ?? [], quizzes: quizzesQ.data ?? [], questions: questionsQ.data ?? [], media: mediaQ.data ?? [] }),
    [gamesQ.data, quizzesQ.data, questionsQ.data, mediaQ.data],
  );
  const xp = curQ.data?.xpRules ?? { theory: 5, video: 10, game: 15, quiz: 20, badge: { name: '', afterGames: 3 } };

  const located = useMemo(() => {
    for (let ci = 0; ci < chapters.length; ci++) {
      const li = chapters[ci]!.lessons.findIndex((l) => l.id === lessonId);
      if (li >= 0) return { lesson: chapters[ci]!.lessons[li]!, ci, li };
    }
    return null;
  }, [chapters, lessonId]);

  useCrumbs([
    { label: 'My Courses', to: '/courses' },
    { label: course?.title ?? 'Course', to: lessonId ? `/courses/${courseId}/build` : undefined },
    { label: lessonId ? (located?.lesson.title || 'Lesson') : 'Outline' },
  ]);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [chapterModal, setChapterModal] = useState<{ index: number | null; title: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'chapter'; index: number } | { kind: 'lesson'; lesson: Lesson } | { kind: 'withdraw' } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<'outline' | 'lesson' | 'preview'>(lessonId ? 'lesson' : 'outline');
  const [targetChapter, setTargetChapter] = useState<number | null>(null);

  // Unsaved-changes guard for in-app navigation away from the builder.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => draft.isPending() && !!useSession.getState().creator && currentLocation.pathname !== nextLocation.pathname && !nextLocation.pathname.startsWith(`/courses/${courseId}/build`));

  if (courseQ.error && !course) return <ErrorState message={courseQ.error.message} onRetry={courseQ.refetch} />;
  if (!course || !draft.chapters) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading course">
        <Skeleton className="h-12 w-2/3" />
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );
  }

  const editable = isEditable(course.status);
  const readOnly = !editable;
  const inReview = course.status === 'In review' || course.status === 'Submitted';
  const versionLabel = `Version ${course.version}${editable ? ' (draft)' : course.status === 'Published' ? ' (live)' : ' (locked)'}`;
  const saveLabel =
    draft.state === 'saving' ? 'Saving…' : draft.state === 'dirty' ? 'Unsaved changes' : draft.state === 'error' ? 'Autosave failed' : draft.savedAt ? `Saved · ${formatTime(draft.savedAt)}` : '';

  const addReason = (type: LessonType): string | null => {
    if (readOnly) return 'This version is read-only.';
    if (type === 'game' && !me.permissions.configureGames) return permissionReason('configureGames');
    if (type === 'quiz' && !me.permissions.quizzes) return permissionReason('quizzes');
    return null;
  };

  const goLesson = (id?: string) => {
    navigate(`/courses/${courseId}/build${id ? `/${id}` : ''}`);
    if (isPhone) setMobileTab(id ? 'lesson' : 'outline');
  };

  const updateLesson = (id: string, patch: Partial<Lesson>) =>
    draft.edit((chs) => chs.map((ch) => ({ ...ch, lessons: ch.lessons.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l)) })));

  const addLesson = async (ci: number, type: LessonType) => {
    const reason = addReason(type);
    if (reason) return toast.error(reason);
    const lesson: Lesson = {
      id: tempId('lsn'),
      type,
      title: DEFAULT_TITLES[type],
      estMinutes: prefsQ.data?.editor.defaultLessonMinutes ?? 6,
      updatedAt: new Date().toISOString(),
      ...(type === 'theory' ? { theoryHtml: '' } : {}),
      ...(type === 'video' ? { video: { source: 'upload' as const, mediaIds: [], completionPercent: 80 } } : {}),
      ...(type === 'resource' ? { resources: [] } : {}),
    };
    try {
      const saved = await draft.edit((chs) => chs.map((ch, i) => (i === ci ? { ...ch, lessons: [...ch.lessons, lesson] } : ch)), { immediate: true });
      const real = saved?.[ci]?.lessons[saved[ci]!.lessons.length - 1];
      if (!real) return;
      toast.success(`${LESSON_TYPE_LABEL[type]} lesson added to chapter ${ci + 1}`);
      if (type === 'game') navigate(`/games?course=${courseId}&lesson=${real.id}`);
      else if (type === 'quiz') {
        const q = await quizService.create({ title: `${chapters[ci]?.title ?? 'Chapter'} quiz`, classNo: course.classNo, syllabusChapterId: course.syllabusChapterId, courseId, lessonId: real.id });
        navigate(`/quizzes/${q.id}?course=${courseId}&lesson=${real.id}`);
      } else goLesson(real.id);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not add the lesson.');
    }
  };

  const saveChapterTitle = async () => {
    if (!chapterModal || !chapterModal.title.trim()) return;
    const title = chapterModal.title.trim();
    if (chapterModal.index === null) {
      await draft.edit((chs) => [...chs, { id: tempId('ch'), title, lessons: [] }], { immediate: true });
      toast.success(`Chapter “${title}” added`);
    } else {
      const idx = chapterModal.index;
      await draft.edit((chs) => chs.map((c, i) => (i === idx ? { ...c, title } : c)), { immediate: true });
      toast.success('Chapter renamed');
    }
    setChapterModal(null);
  };

  const ensureSaved = () => (draft.isPending() ? draft.save() : Promise.resolve(null));

  const outline = (
    <Outline
      chapters={chapters}
      ctx={ctx}
      selectedLessonId={lessonId}
      readOnly={readOnly}
      onSelect={(id) => goLesson(id)}
      onReorderChapters={(next) => draft.edit(() => next, { immediate: true })}
      onReorderLessons={(chId, next) => draft.edit((chs) => chs.map((c) => (c.id === chId ? { ...c, lessons: next } : c)), { immediate: true })}
      onAddLesson={addLesson}
      onAddChapter={() => setChapterModal({ index: null, title: `Chapter ${chapters.length + 1}` })}
      onRenameChapter={(i) => setChapterModal({ index: i, title: chapters[i]!.title })}
      onDeleteChapter={(i) => setConfirm({ kind: 'chapter', index: i })}
      onMoveLesson={(id, to) =>
        draft.edit(
          (chs) => {
            const l = chs.flatMap((c) => c.lessons).find((x) => x.id === id)!;
            return chs.map((c, i) => ({ ...c, lessons: i === to ? [...c.lessons.filter((x) => x.id !== id), l] : c.lessons.filter((x) => x.id !== id) }));
          },
          { immediate: true },
        )
      }
      addDisabledReason={addReason}
    />
  );

  const target = targetChapter ?? chapters.length - 1;
  const gaps = journeyGaps(chapters);
  const lessonsAll = chapters.flatMap((c) => c.lessons);

  const overview = (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-[19px] font-semibold">Course outline</h2>
        <p className="text-[13px] text-muted">{readOnly ? 'Read-only while locked' : 'Drag to reorder chapters and lessons'}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Chapters', chapters.length],
          ['Lessons', lessonsAll.length],
          ['Games', lessonsAll.filter((l) => l.type === 'game').length],
          ['Quizzes', lessonsAll.filter((l) => l.type === 'quiz').length],
        ].map(([k, v]) => (
          <div key={k} className="rounded-ctl bg-bg px-3 py-3">
            <p className="text-xs text-muted">{k}</p>
            <p className="mt-1 font-heading text-xl font-bold">{v}</p>
          </div>
        ))}
      </div>
      {!readOnly && chapters.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold">Add a lesson to</h3>
            <Select
              aria-label="Chapter to add a lesson to"
              className="w-64"
              value={String(target)}
              onChange={(e) => setTargetChapter(Number(e.target.value))}
              options={chapters.map((c, i) => ({ value: String(i), label: `Chapter ${i + 1}: ${c.title}` }))}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {ADDABLE.map((a) => {
              const reason = addReason(a.type);
              return (
                <button
                  key={a.type}
                  type="button"
                  onClick={() => addLesson(target, a.type)}
                  aria-disabled={reason ? true : undefined}
                  title={reason ?? undefined}
                  className={cn('flex items-start gap-3 rounded-card border border-line p-3.5 text-left transition-colors hover:border-primary/60 hover:bg-[#FAFBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', reason && 'cursor-not-allowed opacity-55 hover:border-line hover:bg-transparent')}
                >
                  <LessonTypeIcon type={a.type} size="sm" />
                  <span>
                    <span className="block font-semibold">{a.label}</span>
                    <span className="block text-[13px] text-muted">{reason ?? a.hint}</span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={async () => {
                await ensureSaved();
                navigate(`/courses/${courseId}/preview`);
              }}
              className="flex items-start gap-3 rounded-card border border-line p-3.5 text-left hover:border-primary/60 hover:bg-[#FAFBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex size-7 items-center justify-center rounded-[9px] bg-primary-soft text-primary">
                <Eye className="size-3.5" />
              </span>
              <span>
                <span className="block font-semibold">Student preview</span>
                <span className="block text-[13px] text-muted">See it as a Class {course.classNo} learner</span>
              </span>
            </button>
          </div>
        </>
      )}
      <p className="mt-5 flex items-start gap-2 rounded-ctl bg-bg px-3 py-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          Primary lessons follow the journey <strong>Theory → Video → Practice game → Quiz</strong>. The builder warns if a chapter skips a step; it does not block saving.
        </span>
      </p>
      {gaps.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Journey warnings">
          {gaps.map((g) => (
            <li key={g.chapterIndex} className="flex items-start gap-2 rounded-ctl bg-warning-soft px-3 py-3 text-sm text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {formatGap(g)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  const lessonPanel = !lessonId ? (
    overview
  ) : !located ? (
    <Card>
      <EmptyState title="Lesson not found" description="It may have been deleted or moved." action={<Button onClick={() => goLesson()}>Back to outline</Button>} />
    </Card>
  ) : (
    <LessonEditor
      key={located.lesson.id}
      lesson={located.lesson}
      position={`${located.ci + 1}.${located.li + 1}`}
      readOnly={readOnly}
      ctx={ctx}
      media={mediaQ.data ?? []}
      xpVideo={xp.video}
      xp={xp}
      course={{ id: course.id, classNo: course.classNo, syllabusChapterId: course.syllabusChapterId }}
      spellcheckLang={prefsQ.data?.editor.spellcheckLang ?? 'en-IN'}
      onChange={(p) => updateLesson(located.lesson.id, p)}
      onSave={async () => {
        try {
          await draft.save();
          toast.success('Lesson saved');
        } catch {
          /* toast shown by the hook */
        }
      }}
      onPreview={async () => {
        await ensureSaved();
        navigate(`/courses/${courseId}/preview?lesson=${located.lesson.id}`);
      }}
      onDelete={() => setConfirm({ kind: 'lesson', lesson: located.lesson })}
      ensureSaved={ensureSaved}
      games={gamesQ.data ?? []}
      quizzes={quizzesQ.data ?? []}
    />
  );

  return (
    <>
      <PageHeader
        title={course.title}
        chip={<StatusChip status={course.status === 'Submitted' ? 'Submitted' : course.status} />}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-1.5">
            <span>
              {course.board} · {course.subject} · Class {course.classNo} · {versionLabel}
            </span>
            {saveLabel && (
              <span aria-live="polite" className={cn(draft.state === 'error' && 'font-semibold text-error', draft.state === 'dirty' && 'text-warning')}>
                · {saveLabel}
              </span>
            )}
            {draft.state === 'error' && (
              <Button variant="link" size="sm" onClick={() => draft.save().catch(() => undefined)}>
                Retry
              </Button>
            )}
          </span>
        }
        actions={
          <>
            {!readOnly && (
              <Button variant="ghost" onClick={() => setDetailsOpen(true)}>
                <Pencil /> Details
              </Button>
            )}
            <Button
              variant="secondary"
              disabledReason={lessonsAll.length === 0 ? 'Add a lesson first.' : null}
              onClick={async () => {
                await ensureSaved();
                navigate(`/courses/${courseId}/preview${lessonId ? `?lesson=${lessonId}` : ''}`);
              }}
            >
              <Eye /> Student preview
            </Button>
            <Button
              disabledReason={inReview ? 'Already in review.' : course.status === 'Published' ? 'This version is live. Start a new version to make changes.' : null}
              onClick={async () => {
                await ensureSaved();
                setSubmitOpen(true);
              }}
            >
              <Send /> {me.permissions.publishDirectly ? 'Publish' : 'Submit for review'}
            </Button>
          </>
        }
      />

      <StateBanner
        course={course}
        onWithdraw={() => setConfirm({ kind: 'withdraw' })}
        onNewVersion={async () => {
          try {
            const c = await courseService.newVersion(course.id);
            toast.success(`Started version ${c.version} as a draft. v${c.liveVersion} stays live.`);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not start a new version.');
          }
        }}
      />

      {isPhone ? (
        <>
          <Tabs
            ariaLabel="Builder sections"
            className="mb-4"
            value={mobileTab}
            onChange={(v) => setMobileTab(v as typeof mobileTab)}
            items={[
              { value: 'outline', label: 'Outline', count: lessonsAll.length },
              { value: 'lesson', label: 'Lesson' },
              { value: 'preview', label: 'Preview' },
            ]}
          />
          {mobileTab === 'outline' && outline}
          {mobileTab === 'lesson' && lessonPanel}
          {mobileTab === 'preview' &&
            (located ? (
              <Card className="p-4">
                <p className="mb-3 text-xs font-semibold text-muted">Preview only · no XP recorded</p>
                <LessonView lesson={located.lesson} ctx={ctx} xp={xp} classNo={course.classNo} />
              </Card>
            ) : (
              <Card>
                <EmptyState title="Pick a lesson to preview" action={<Button onClick={() => setMobileTab('outline')}>Open outline</Button>} />
              </Card>
            ))}
        </>
      ) : (
        <div className={cn('grid items-start gap-4', outlineOpen ? (isTablet ? 'grid-cols-[300px_1fr]' : 'grid-cols-[360px_1fr]') : 'grid-cols-1')}>
          {outlineOpen && <div className="min-w-0">{outline}</div>}
          <div className="min-w-0">
            {isTablet && (
              <Button variant="ghost" size="sm" className="mb-2" onClick={() => setOutlineOpen((o) => !o)} aria-expanded={outlineOpen}>
                {outlineOpen ? <PanelLeftClose /> : <PanelLeftOpen />} {outlineOpen ? 'Hide outline' : 'Show outline'}
              </Button>
            )}
            {lessonPanel}
          </div>
        </div>
      )}

      <SubmitForReviewModal
        open={submitOpen}
        onOpenChange={setSubmitOpen}
        courseId={course.id}
        courseTitle={course.title}
        version={course.version}
        chapters={chapters}
        ctx={ctx}
        publishDirectly={me.permissions.publishDirectly}
        beforeSubmit={ensureSaved}
        onSubmitted={() => goLesson()}
      />

      <Modal
        open={!!chapterModal}
        onOpenChange={(o) => !o && setChapterModal(null)}
        title={chapterModal?.index === null ? 'Add chapter' : 'Rename chapter'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setChapterModal(null)}>
              Cancel
            </Button>
            <Button onClick={saveChapterTitle} disabled={!chapterModal?.title.trim()}>
              {chapterModal?.index === null ? 'Add chapter' : 'Save'}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveChapterTitle();
          }}
        >
          <FormField label="Chapter title" required error={chapterModal && !chapterModal.title.trim() ? 'Enter a title.' : undefined}>
            <Input autoFocus value={chapterModal?.title ?? ''} onChange={(e) => setChapterModal((m) => (m ? { ...m, title: e.target.value } : m))} />
          </FormField>
        </form>
      </Modal>

      <CourseDetailsModal open={detailsOpen} onOpenChange={setDetailsOpen} courseId={course.id} title={course.title} description={course.description} />

      <ConfirmDialog
        open={confirm?.kind === 'chapter'}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive
        title="Delete chapter?"
        confirmLabel="Delete chapter"
        description={
          confirm?.kind === 'chapter' && (
            <>
              <strong>
                Chapter {confirm.index + 1}: {chapters[confirm.index]?.title}
              </strong>{' '}
              and its {chapters[confirm.index]?.lessons.length ?? 0} lessons will be removed from this draft. Games and quizzes stay in your library.
            </>
          )
        }
        onConfirm={async () => {
          if (confirm?.kind !== 'chapter') return;
          const removed = chapters[confirm.index];
          await draft.edit((chs) => chs.filter((_, i) => i !== confirm.index), { immediate: true });
          if (removed?.lessons.some((l) => l.id === lessonId)) goLesson();
          toast.success('Chapter deleted');
        }}
      />
      <ConfirmDialog
        open={confirm?.kind === 'lesson'}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive
        title="Delete lesson?"
        confirmLabel="Delete lesson"
        description={
          confirm?.kind === 'lesson' && (
            <>
              <strong>{confirm.lesson.title}</strong> will be removed from this draft. {confirm.lesson.type === 'game' || confirm.lesson.type === 'quiz' ? 'Its activity stays in your library.' : ''}
            </>
          )
        }
        onConfirm={async () => {
          if (confirm?.kind !== 'lesson') return;
          const id = confirm.lesson.id;
          await draft.edit((chs) => chs.map((c) => ({ ...c, lessons: c.lessons.filter((l) => l.id !== id) })), { immediate: true });
          goLesson();
          toast.success('Lesson deleted');
        }}
      />
      <ConfirmDialog
        open={confirm?.kind === 'withdraw'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Withdraw to edit?"
        confirmLabel="Withdraw"
        description={
          <>
            <strong>
              {course.title} v{course.version}
            </strong>{' '}
            leaves the review queue and becomes an editable draft again. Submit it again when you are ready.
          </>
        }
        onConfirm={async () => {
          try {
            await courseService.withdraw(course.id);
            toast.success('Withdrawn. You can edit again.');
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not withdraw.');
          }
        }}
      />

      <Modal
        open={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.state === 'blocked' && blocker.reset()}
        title="Leave with unsaved changes?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>
              Stay
            </Button>
            <Button variant="destructive-outline" onClick={() => blocker.proceed?.()}>
              Leave without saving
            </Button>
            <Button
              onClick={async () => {
                try {
                  await draft.save();
                  blocker.proceed?.();
                } catch {
                  blocker.reset?.();
                }
              }}
            >
              Save and leave
            </Button>
          </>
        }
      >
        <p className="text-sm">Your latest edits to {course.title} have not been saved yet.</p>
      </Modal>
    </>
  );
}

function StateBanner({ course, onWithdraw, onNewVersion }: { course: { status: string; version: number; liveVersion?: number; availableForPackages?: boolean; latestSubmissionId?: string; openComments: number }; onWithdraw: () => void; onNewVersion: () => void }) {
  if (course.status === 'In review' || course.status === 'Submitted') {
    return (
      <div role="status" className="mb-4 flex flex-col gap-3 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning sm:flex-row sm:items-center">
        <Lock className="hidden size-4 shrink-0 sm:block" />
        <p className="flex-1 text-ink">
          <strong>Version {course.version} is {course.status.toLowerCase()} and locked.</strong> The builder is read-only until Super Admin decides. Withdraw it to make changes.
        </p>
        <div className="flex gap-2">
          {course.latestSubmissionId && (
            <Button variant="secondary" size="sm" asChild>
              <Link to={`/reviews/${course.latestSubmissionId}`}>View submission</Link>
            </Button>
          )}
          <Button size="sm" onClick={onWithdraw}>
            Withdraw to edit
          </Button>
        </div>
      </div>
    );
  }
  if (course.status === 'Published') {
    return (
      <div role="status" className="mb-4 flex flex-col gap-3 rounded-card bg-success-soft px-4 py-3 text-sm sm:flex-row sm:items-center">
        <Lock className="hidden size-4 shrink-0 text-success sm:block" />
        <p className="flex-1 text-ink">
          <strong>Version {course.liveVersion} is live</strong>{course.availableForPackages ? ' and available for product packages' : ''}. Editing creates version {course.version + 1} as a draft; the live version stays published until the new one is approved.
        </p>
        <Button size="sm" onClick={onNewVersion}>
          Edit as version {course.version + 1}
        </Button>
      </div>
    );
  }
  if (course.status === 'Changes requested') {
    return (
      <div role="status" className="mb-4 flex flex-col gap-3 rounded-card bg-error-soft px-4 py-3 text-sm sm:flex-row sm:items-center">
        <MessageSquareWarning className="hidden size-4 shrink-0 text-error sm:block" />
        <p className="flex-1 text-ink">
          <strong className="text-error">Changes requested.</strong> {course.openComments} open comment{course.openComments === 1 ? '' : 's'} from the reviewer. You are editing version {course.version}.
        </p>
        {course.latestSubmissionId && (
          <Button variant="secondary" size="sm" asChild>
            <Link to={`/reviews/${course.latestSubmissionId}`}>Open feedback</Link>
          </Button>
        )}
      </div>
    );
  }
  return null;
}

function LessonEditor(p: {
  lesson: Lesson;
  position: string;
  readOnly: boolean;
  ctx: ContentLookup;
  media: import('@/types/api').MediaWithUsage[];
  xpVideo: number;
  xp: import('@/types').XpRules;
  course: { id: string; classNo: number; syllabusChapterId: string };
  spellcheckLang: string;
  games: import('@/types/api').GameSummary[];
  quizzes: import('@/types/api').QuizSummary[];
  onChange: (patch: Partial<Lesson>) => void;
  onSave: () => void;
  onPreview: () => void;
  onDelete: () => void;
  ensureSaved: () => Promise<unknown>;
}) {
  const { lesson } = p;
  const titleError = !lesson.title.trim() ? 'Lesson title is required.' : undefined;
  const heading = { theory: 'Theory lesson', video: 'Video lesson', resource: 'Resource lesson', game: 'Practice game lesson', quiz: 'Quiz lesson' }[lesson.type];
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 font-heading text-[19px] font-semibold">
          <LessonTypeIcon type={lesson.type} size="sm" /> {heading}
        </h2>
        <span className="text-[13px] text-muted">Lesson {p.position}</span>
      </div>
      <div className="space-y-4">
        <div className={cn('grid gap-3', lesson.type === 'theory' && 'sm:grid-cols-[1fr_160px]')}>
          <FormField label="Lesson title" required error={titleError}>
            <Input value={lesson.title} onChange={(e) => p.onChange({ title: e.target.value })} readOnly={p.readOnly} maxLength={90} />
          </FormField>
          {lesson.type === 'theory' && (
            <FormField label="Estimated time">
              <Select
                value={String(lesson.estMinutes)}
                disabled={p.readOnly}
                onChange={(e) => p.onChange({ estMinutes: Number(e.target.value) })}
                options={[3, 5, 6, 8, 10, 15, 20].map((n) => ({ value: String(n), label: `${n} min` }))}
              />
            </FormField>
          )}
        </div>
        {lesson.type === 'theory' && <TheoryEditor lesson={lesson} onChange={p.onChange} readOnly={p.readOnly} spellcheckLang={p.spellcheckLang} />}
        {lesson.type === 'video' && <VideoEditor lesson={lesson} onChange={p.onChange} readOnly={p.readOnly} media={p.media} xp={p.xpVideo} />}
        {lesson.type === 'resource' && <ResourceEditor lesson={lesson} onChange={p.onChange} readOnly={p.readOnly} media={p.media} />}
        {lesson.type === 'game' && <GameLessonPanel lesson={lesson} courseId={p.course.id} classNo={p.course.classNo} games={p.games} xp={p.xp.game} readOnly={p.readOnly} onChange={p.onChange} ensureSaved={p.ensureSaved} />}
        {lesson.type === 'quiz' && (
          <QuizLessonPanel lesson={lesson} courseId={p.course.id} classNo={p.course.classNo} syllabusChapterId={p.course.syllabusChapterId} quizzes={p.quizzes} xp={p.xp.quiz} readOnly={p.readOnly} onChange={p.onChange} ensureSaved={p.ensureSaved} />
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {!p.readOnly ? (
          <Button variant="destructive-outline" onClick={p.onDelete}>
            <Trash2 /> Delete lesson
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={p.onPreview}>
            Preview
          </Button>
          {!p.readOnly && (
            <Button onClick={p.onSave} disabledReason={titleError ?? null}>
              Save lesson
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function CourseDetailsModal({ open, onOpenChange, courseId, title, description }: { open: boolean; onOpenChange: (o: boolean) => void; courseId: string; title: string; description: string }) {
  const [t, setT] = useState(title);
  const [d, setD] = useState(description);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setT(title);
      setD(description);
      setErr('');
    }
  }, [open, title, description]);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Course details"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (t.trim().length < 3) return setErr('Enter a title of at least 3 characters.');
              setBusy(true);
              try {
                await courseService.update(courseId, { title: t.trim(), description: d, logAction: 'Edited course details' });
                toast.success('Details saved');
                onOpenChange(false);
              } catch (e) {
                setErr(e instanceof ApiError ? e.message : 'Could not save.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Save details
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Course title" required error={err} hint="Must be unique within the class.">
          <Input value={t} onChange={(e) => setT(e.target.value)} />
        </FormField>
        <FormField label="Short description">
          <Textarea value={d} onChange={(e) => setD(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}

