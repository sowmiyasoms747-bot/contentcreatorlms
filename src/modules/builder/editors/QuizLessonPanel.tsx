import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { permissionReason } from '@/components/common/PermissionGate';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { StatusChip } from '@/components/ui/status-chip';
import { usePermission } from '@/hooks/useCreator';
import { quizService } from '@/modules/quizzes/service';
import type { Lesson } from '@/types';
import type { QuizSummary } from '@/types/api';

export function QuizLessonPanel({ lesson, courseId, classNo, syllabusChapterId, quizzes, xp, readOnly, onChange, ensureSaved }: { lesson: Lesson; courseId: string; classNo: number; syllabusChapterId: string; quizzes: QuizSummary[]; xp: number; readOnly: boolean; onChange: (p: Partial<Lesson>) => void; ensureSaved: () => Promise<unknown> }) {
  const navigate = useNavigate();
  const canQuiz = usePermission('quizzes');
  const reason = canQuiz ? null : permissionReason('quizzes');
  const [busy, setBusy] = useState(false);
  const quiz = quizzes.find((q) => q.id === lesson.quizId);
  const link = `course=${courseId}&lesson=${lesson.id}`;
  const options = quizzes.filter((q) => q.classNo === classNo && q.id !== lesson.quizId);
  return quiz ? (
    <div className="space-y-3 rounded-card border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">{quiz.title}</p>
        <StatusChip status={quiz.status} size="sm" />
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div><dt className="text-muted">Questions</dt><dd className="font-semibold">{quiz.questionIds.length}</dd></div>
        <div><dt className="text-muted">Marks</dt><dd className="font-semibold">{quiz.marks}</dd></div>
        <div><dt className="text-muted">Type</dt><dd className="font-semibold">{quiz.kind === 'chapter-test' ? 'Chapter test' : 'Practice quiz'}</dd></div>
        <div><dt className="text-muted">XP (Super Admin)</dt><dd className="font-semibold">{xp} XP</dd></div>
      </dl>
      {quiz.status === 'Draft' && <p className="rounded-ctl bg-warning-soft px-3 py-2 text-xs font-medium text-warning">Draft quiz. Open the quiz builder and save it as ready to complete this lesson.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabledReason={reason} onClick={async () => { await ensureSaved(); navigate(`/quizzes/${quiz.id}?${link}`); }}>
          Open quiz builder
        </Button>
        {!readOnly && (
          <Button variant="ghost" onClick={() => onChange({ quizId: undefined })}>
            Detach
          </Button>
        )}
      </div>
    </div>
  ) : (
    <div className="rounded-card border border-dashed border-line p-5">
      <p className="font-semibold">No quiz attached yet</p>
      <p className="mt-1 text-sm text-muted">Create a quiz from new or question-bank questions, or attach one you already made.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Button
          loading={busy}
          disabledReason={reason ?? (readOnly ? 'This version is read-only.' : null)}
          onClick={async () => {
            setBusy(true);
            try {
              await ensureSaved();
              const q = await quizService.create({ title: lesson.title || 'Quiz', classNo, syllabusChapterId, courseId, lessonId: lesson.id });
              navigate(`/quizzes/${q.id}?${link}`);
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Create quiz
        </Button>
        {options.length > 0 && (
          <Select
            aria-label="Attach an existing quiz"
            className="sm:w-72"
            disabled={readOnly}
            value=""
            onChange={(e) => e.target.value && onChange({ quizId: e.target.value })}
            options={[{ value: '', label: 'Attach an existing quiz…' }, ...options.map((q) => ({ value: q.id, label: `${q.title} · ${q.questionIds.length} questions` }))]}
          />
        )}
      </div>
    </div>
  );
}
