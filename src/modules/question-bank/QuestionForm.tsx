import { ImagePlus, Plus, X } from 'lucide-react';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio } from '@/components/ui/controls';
import { Input, Select, Textarea } from '@/components/ui/input';
import type { Bloom, Difficulty, QuestionType, SyllabusChapter } from '@/types';
import { QUESTION_TYPE_LABELS } from '@/types';
import { questionProblem } from '@/utils/course';
import { uid } from '@/utils/ids';
import { cn } from '@/utils/cn';
import type { QuestionInput } from './service';

export const BLOOMS: Bloom[] = ['Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create'];

export function blankQuestion(classNo: number, syllabusChapterId: string, type: QuestionType = 'mcq-single'): QuestionInput {
  return retype(
    { classNo, syllabusChapterId, type, text: '', options: [], answer: '', pairs: [], order: [], marks: 1, explanation: '', difficulty: 'Easy', bloom: 'Understand', status: 'Draft' },
    type,
  );
}

/** Switching type keeps the text and resets the answer shape. */
export function retype(q: QuestionInput, type: QuestionType): QuestionInput {
  const next = { ...q, type };
  if (type === 'true-false') next.options = [{ id: uid('o'), text: 'True', correct: false }, { id: uid('o'), text: 'False', correct: false }];
  else if (type === 'mcq-single' || type === 'mcq-multi') {
    next.options = q.options.length >= 2 && q.type !== 'true-false' ? q.options.map((o) => ({ ...o, correct: type === 'mcq-single' ? false : o.correct })) : Array.from({ length: 4 }, () => ({ id: uid('o'), text: '', correct: false }));
  } else next.options = [];
  if (type === 'match' && next.pairs.length === 0) next.pairs = [{ id: uid('m'), left: '', right: '' }, { id: uid('m'), left: '', right: '' }];
  if (type === 'ordering' && next.order.length === 0) next.order = [{ id: uid('r'), text: '' }, { id: uid('r'), text: '' }, { id: uid('r'), text: '' }];
  return next;
}

export function QuestionForm({
  value,
  onChange,
  showErrors,
  classes,
  chapters,
  idPrefix = 'q',
  readOnly,
}: {
  value: QuestionInput;
  onChange: (q: QuestionInput) => void;
  showErrors: boolean;
  classes?: number[];
  chapters?: SyllabusChapter[];
  idPrefix?: string;
  readOnly?: boolean;
}) {
  const q = value;
  const set = (p: Partial<QuestionInput>) => onChange({ ...q, ...p });
  const problem = questionProblem(q);
  const answerProblem = showErrors && problem && !/text is required/.test(problem) ? problem : undefined;
  return (
    <fieldset disabled={readOnly} className="space-y-4">
      <legend className="sr-only">Question</legend>
      {classes && chapters && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Class">
            <Select value={String(q.classNo)} onChange={(e) => set({ classNo: Number(e.target.value), syllabusChapterId: '' })} options={classes.map((n) => ({ value: String(n), label: `Class ${n}` }))} />
          </FormField>
          <FormField label="Chapter" error={showErrors && !q.syllabusChapterId ? 'Choose a chapter.' : undefined}>
            <Select
              value={q.syllabusChapterId}
              onChange={(e) => set({ syllabusChapterId: e.target.value })}
              options={[{ value: '', label: 'Choose a chapter' }, ...chapters.filter((c) => c.classNo === q.classNo).map((c) => ({ value: c.id, label: `${c.number}. ${c.title}` }))]}
            />
          </FormField>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <FormField label="Question type">
          <Select value={q.type} onChange={(e) => onChange(retype(q, e.target.value as QuestionType))} options={(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((t) => ({ value: t, label: QUESTION_TYPE_LABELS[t] }))} />
        </FormField>
        <FormField label="Marks">
          <Input type="number" min={1} max={10} value={q.marks} onChange={(e) => set({ marks: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
        </FormField>
      </div>
      <FormField label="Question" required error={showErrors && !q.text.trim() ? 'Question text is required.' : undefined}>
        <Textarea value={q.text} onChange={(e) => set({ text: e.target.value })} placeholder="Which picture shows one quarter shaded?" />
      </FormField>

      {(q.type === 'mcq-single' || q.type === 'mcq-multi' || q.type === 'true-false') && (
        <div role="group" aria-labelledby={`${idPrefix}-opts`}>
          <p id={`${idPrefix}-opts`} className="mb-2 text-sm font-semibold">
            Options ({q.type === 'mcq-multi' ? 'select every correct one' : 'select the correct one'})
          </p>
          <ul className="space-y-2">
            {q.options.map((o, i) => (
              <li key={o.id} className="flex items-center gap-2">
                {q.type === 'mcq-multi' ? (
                  <Checkbox aria-label={`Option ${i + 1} is correct`} checked={o.correct} onCheckedChange={(v) => set({ options: q.options.map((x) => (x.id === o.id ? { ...x, correct: v } : x)) })} />
                ) : (
                  <Radio name={`${idPrefix}-correct`} value={o.id} checked={o.correct} tone="success" onChange={() => set({ options: q.options.map((x) => ({ ...x, correct: x.id === o.id })) })} label={<span className="sr-only">Option {i + 1} is correct</span>} />
                )}
                <Input
                  aria-label={`Option ${i + 1}`}
                  value={o.text}
                  readOnly={q.type === 'true-false'}
                  onChange={(e) => set({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })}
                  className={cn(o.correct && 'border-success bg-success-soft/60')}
                  placeholder={`Option ${i + 1}`}
                />
                {q.type !== 'true-false' && (
                  <>
                    <label className={cn('flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-ctl text-muted hover:bg-neutral-soft focus-within:ring-2 focus-within:ring-primary', o.image && 'text-primary')} title={o.image ? `Image: ${o.image}` : 'Add image (simulated)'}>
                      <ImagePlus className="size-4" aria-hidden />
                      <span className="sr-only">{o.image ? `Replace image for option ${i + 1} (${o.image})` : `Add image to option ${i + 1}`}</span>
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && set({ options: q.options.map((x) => (x.id === o.id ? { ...x, image: e.target.files![0]!.name } : x)) })} />
                    </label>
                    <Button size="icon" variant="subtle" aria-label={`Remove option ${i + 1}`} disabledReason={q.options.length <= 2 ? 'Keep at least two options.' : null} onClick={() => set({ options: q.options.filter((x) => x.id !== o.id) })}>
                      <X />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
          {q.type !== 'true-false' && (
            <Button size="sm" variant="ghost" className="mt-2" disabledReason={q.options.length >= 6 ? 'Maximum 6 options.' : null} onClick={() => set({ options: [...q.options, { id: uid('o'), text: '', correct: false }] })}>
              <Plus /> Add option
            </Button>
          )}
        </div>
      )}
      {(q.type === 'fill-blank' || q.type === 'short-answer') && (
        <FormField label={q.type === 'fill-blank' ? 'Correct word or number for the blank (____)' : 'Model answer'} required>
          <Input value={q.answer} onChange={(e) => set({ answer: e.target.value })} />
        </FormField>
      )}
      {q.type === 'match' && (
        <div>
          <p className="mb-2 text-sm font-semibold">Pairs</p>
          <ul className="space-y-2">
            {q.pairs.map((p, i) => (
              <li key={p.id} className="grid grid-cols-[1fr_1fr_40px] gap-2">
                <Input aria-label={`Pair ${i + 1} left`} value={p.left} onChange={(e) => set({ pairs: q.pairs.map((x) => (x.id === p.id ? { ...x, left: e.target.value } : x)) })} placeholder="½" />
                <Input aria-label={`Pair ${i + 1} right`} value={p.right} onChange={(e) => set({ pairs: q.pairs.map((x) => (x.id === p.id ? { ...x, right: e.target.value } : x)) })} placeholder="one half" />
                <Button size="icon" variant="subtle" aria-label={`Remove pair ${i + 1}`} disabledReason={q.pairs.length <= 2 ? 'Keep at least two pairs.' : null} onClick={() => set({ pairs: q.pairs.filter((x) => x.id !== p.id) })}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => set({ pairs: [...q.pairs, { id: uid('m'), left: '', right: '' }] })}>
            <Plus /> Add pair
          </Button>
        </div>
      )}
      {q.type === 'ordering' && (
        <div>
          <p className="mb-2 text-sm font-semibold">Items in the correct order</p>
          <ol className="space-y-2">
            {q.order.map((o, i) => (
              <li key={o.id} className="grid grid-cols-[24px_1fr_40px] items-center gap-2">
                <span className="text-sm text-muted">{i + 1}.</span>
                <Input aria-label={`Item ${i + 1}`} value={o.text} onChange={(e) => set({ order: q.order.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} />
                <Button size="icon" variant="subtle" aria-label={`Remove item ${i + 1}`} disabledReason={q.order.length <= 2 ? 'Keep at least two items.' : null} onClick={() => set({ order: q.order.filter((x) => x.id !== o.id) })}>
                  <X />
                </Button>
              </li>
            ))}
          </ol>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => set({ order: [...q.order, { id: uid('r'), text: '' }] })}>
            <Plus /> Add item
          </Button>
        </div>
      )}
      {answerProblem && (
        <p role="alert" className="rounded-ctl bg-error-soft px-3 py-2 text-sm font-medium text-error">
          {answerProblem}
        </p>
      )}
      <FormField label="Explanation shown after answering">
        <Textarea value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} className="min-h-[64px]" placeholder="A quarter means 1 of 4 equal parts." />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Difficulty">
          <Select value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })} options={['Easy', 'Medium', 'Hard'].map((v) => ({ value: v, label: v }))} />
        </FormField>
        <FormField label="Bloom level">
          <Select value={q.bloom} onChange={(e) => set({ bloom: e.target.value as Bloom })} options={BLOOMS.map((v) => ({ value: v, label: v }))} />
        </FormField>
        <FormField label="Bank status" hint="Approved is set by Super Admin.">
          <Select
            value={q.status}
            onChange={(e) => set({ status: e.target.value as QuestionInput['status'] })}
            options={[
              { value: 'Draft', label: 'Draft' },
              { value: 'In review', label: 'In review' },
              { value: 'Approved', label: 'Approved (Super Admin)', disabled: q.status !== 'Approved' },
            ]}
          />
        </FormField>
      </div>
    </fieldset>
  );
}
