import type { Bloom, Difficulty, QuestionType, SyllabusChapter } from '@/types';
import { questionProblem } from '@/utils/course';
import { parseCsv, toCsv } from '@/utils/csv';
import { uid } from '@/utils/ids';
import type { QuestionInput } from './service';

export const CSV_HEADER = ['class', 'chapter', 'type', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct', 'marks', 'difficulty', 'bloom', 'explanation'];

const TYPES: Record<string, QuestionType> = {
  mcq: 'mcq-single',
  'mcq-single': 'mcq-single',
  'mcq-multi': 'mcq-multi',
  'true-false': 'true-false',
  'fill-blank': 'fill-blank',
  'short-answer': 'short-answer',
};
const DIFFS: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const BLOOMS: Bloom[] = ['Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create'];

export function templateCsv(): string {
  return toCsv(CSV_HEADER, [
    ['4', '6', 'mcq', 'What fraction of the pizza is left if 1 of 4 slices is eaten?', '1/4', '2/4', '3/4', '4/4', 'C', '1', 'Easy', 'Apply', '3 of the 4 slices are left.'],
    ['4', '6', 'mcq-multi', 'Which fractions are equal to one half?', '2/4', '1/3', '3/6', '2/5', 'A;C', '2', 'Medium', 'Understand', ''],
    ['4', '6', 'true-false', 'A quarter is bigger than a half.', '', '', '', '', 'False', '1', 'Easy', 'Remember', ''],
    ['4', '6', 'fill-blank', 'Two quarters make one ____.', '', '', '', '', 'half', '1', 'Easy', 'Remember', ''],
  ]);
}

export interface ImportRow {
  line: number;
  raw: string[];
  question?: QuestionInput;
  errors: string[];
}

/** Parse and validate a question CSV. Pure, so it is unit tested. */
export function parseQuestionCsv(text: string, ctx: { classes: number[]; chapters: SyllabusChapter[] }): { rows: ImportRow[]; headerError?: string } {
  const table = parseCsv(text.replace(/^\uFEFF/, '')).filter((r) => r.some((c) => c.trim() !== ''));
  if (table.length === 0) return { rows: [], headerError: 'The file is empty.' };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const missing = CSV_HEADER.filter((h) => !header.includes(h) && !['option_c', 'option_d', 'bloom', 'explanation'].includes(h));
  if (missing.length) return { rows: [], headerError: `Missing column(s): ${missing.join(', ')}. Download the template to see the expected columns.` };
  const col = (r: string[], name: string) => (r[header.indexOf(name)] ?? '').trim();

  const rows = table.slice(1).map((r, i): ImportRow => {
    const errors: string[] = [];
    const line = i + 2;
    const classNo = Number(col(r, 'class'));
    if (!ctx.classes.includes(classNo)) errors.push(`Class "${col(r, 'class')}" is not allocated to you.`);
    const chNum = Number(col(r, 'chapter'));
    const chapter = ctx.chapters.find((c) => c.classNo === classNo && c.number === chNum);
    if (!chapter) errors.push(`Chapter "${col(r, 'chapter')}" is not in the Class ${col(r, 'class') || '?'} syllabus.`);
    const type = TYPES[col(r, 'type').toLowerCase()];
    if (!type) errors.push(`Type "${col(r, 'type')}" is not supported. Use mcq, mcq-multi, true-false, fill-blank or short-answer.`);
    const marks = col(r, 'marks') ? Number(col(r, 'marks')) : 1;
    if (!Number.isInteger(marks) || marks < 1 || marks > 10) errors.push('Marks must be a whole number from 1 to 10.');
    const diffRaw = col(r, 'difficulty') || 'Easy';
    const difficulty = DIFFS.find((d) => d.toLowerCase() === diffRaw.toLowerCase());
    if (!difficulty) errors.push(`Difficulty "${diffRaw}" must be Easy, Medium or Hard.`);
    const bloomRaw = col(r, 'bloom') || 'Understand';
    const bloom = BLOOMS.find((b) => b.toLowerCase() === bloomRaw.toLowerCase().replace('analyze', 'analyse'));
    if (!bloom) errors.push(`Bloom level "${bloomRaw}" is not recognised.`);
    if (errors.length || !type || !chapter) return { line, raw: r, errors };

    const correct = col(r, 'correct');
    const q: QuestionInput = {
      classNo,
      syllabusChapterId: chapter.id,
      type,
      text: col(r, 'question'),
      options: [],
      answer: '',
      pairs: [],
      order: [],
      marks,
      explanation: col(r, 'explanation'),
      difficulty: difficulty!,
      bloom: bloom!,
      status: 'Draft',
    };
    if (type === 'mcq-single' || type === 'mcq-multi') {
      const letters = correct.toUpperCase().split(/[;,\s]+/).filter(Boolean);
      q.options = ['a', 'b', 'c', 'd']
        .map((k) => ({ k: k.toUpperCase(), text: col(r, `option_${k}`) }))
        .filter((o) => o.text)
        .map((o) => ({ id: uid('o'), text: o.text, correct: letters.includes(o.k) }));
      const bad = letters.filter((l) => !q.options.some((_, idx) => 'ABCD'[idx] === l));
      if (!letters.length) errors.push('Correct must name the right option letter(s), e.g. B or A;C.');
      else if (bad.length) errors.push(`Correct "${correct}" points at an empty option.`);
      if (type === 'mcq-single' && letters.length > 1) errors.push('A one-answer MCQ can only have one correct letter.');
    } else if (type === 'true-false') {
      const v = correct.toLowerCase();
      if (v !== 'true' && v !== 'false') errors.push('Correct must be True or False.');
      q.options = [
        { id: uid('o'), text: 'True', correct: v === 'true' },
        { id: uid('o'), text: 'False', correct: v === 'false' },
      ];
    } else {
      q.answer = correct;
    }
    if (!errors.length) {
      const p = questionProblem(q);
      if (p) errors.push(p);
    }
    return { line, raw: r, question: errors.length ? undefined : q, errors };
  });
  return { rows };
}
