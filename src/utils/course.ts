import type { Course, CourseChapter, GameActivity, Lesson, LessonType, MediaItem, Question, Quiz } from '@/types';

export interface ContentLookup {
  games: GameActivity[];
  quizzes: Quiz[];
  questions: Question[];
  media: MediaItem[];
}

export const LESSON_TYPE_LABEL: Record<LessonType, string> = {
  theory: 'Theory',
  video: 'Video',
  resource: 'Resource',
  game: 'Practice game',
  quiz: 'Quiz',
};

export function htmlText(html: string | undefined): string {
  return (html ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Images inside theory HTML that are missing alt text. */
export function imagesMissingAlt(html: string | undefined): number {
  const imgs = (html ?? '').match(/<img\b[^>]*>/gi) ?? [];
  return imgs.filter((tag) => {
    const m = /\balt\s*=\s*"([^"]*)"/i.exec(tag);
    return !m || m[1]!.trim() === '';
  }).length;
}

export function questionHasCorrectAnswer(q: Question): boolean {
  switch (q.type) {
    case 'mcq-single':
      return q.options.filter((o) => o.correct).length === 1 && q.options.every((o) => o.text.trim() || o.image);
    case 'true-false':
      return q.options.filter((o) => o.correct).length === 1;
    case 'mcq-multi':
      return q.options.some((o) => o.correct);
    case 'fill-blank':
    case 'short-answer':
      return q.answer.trim().length > 0;
    case 'match':
      return q.pairs.length >= 2 && q.pairs.every((p) => p.left.trim() && p.right.trim());
    case 'ordering':
      return q.order.length >= 2 && q.order.every((o) => o.text.trim());
  }
}

/** Returns the human reason a question is invalid, or null. */
export function questionProblem(q: Pick<Question, 'type' | 'text' | 'options' | 'answer' | 'pairs' | 'order'>): string | null {
  if (!q.text.trim()) return 'Question text is required.';
  const correct = q.options.filter((o) => o.correct).length;
  switch (q.type) {
    case 'mcq-single':
      if (q.options.length < 2) return 'Add at least two options.';
      if (q.options.some((o) => !o.text.trim() && !o.image)) return 'Every option needs text or an image.';
      if (correct !== 1) return correct === 0 ? 'Mark the correct option.' : 'Single-answer MCQ needs exactly one correct option.';
      return null;
    case 'mcq-multi':
      if (q.options.length < 2) return 'Add at least two options.';
      if (q.options.some((o) => !o.text.trim() && !o.image)) return 'Every option needs text or an image.';
      if (correct < 1) return 'Mark at least one correct option.';
      return null;
    case 'true-false':
      return correct === 1 ? null : 'Choose True or False as the correct answer.';
    case 'fill-blank':
    case 'short-answer':
      return q.answer.trim() ? null : 'Enter the expected answer.';
    case 'match':
      if (q.pairs.length < 2) return 'Add at least two pairs.';
      return q.pairs.every((p) => p.left.trim() && p.right.trim()) ? null : 'Complete both sides of every pair.';
    case 'ordering':
      if (q.order.length < 2) return 'Add at least two items.';
      return q.order.every((o) => o.text.trim()) ? null : 'Every item needs text.';
  }
}

export function lessonHasContent(lesson: Lesson, ctx: ContentLookup): boolean {
  if (!lesson.title.trim()) return false;
  switch (lesson.type) {
    case 'theory':
      return htmlText(lesson.theoryHtml).length > 0;
    case 'video': {
      const v = lesson.video;
      if (!v) return false;
      if (v.source === 'youtube') return !!v.youtubeUrl?.trim();
      return v.mediaIds.some((id) => ctx.media.find((m) => m.id === id)?.status === 'Ready');
    }
    case 'resource':
      return (lesson.resources ?? []).length > 0;
    case 'game': {
      const g = ctx.games.find((x) => x.id === lesson.gameId);
      return !!g && g.status === 'Ready';
    }
    case 'quiz': {
      const q = ctx.quizzes.find((x) => x.id === lesson.quizId);
      return !!q && q.status === 'Ready' && q.questionIds.length > 0;
    }
  }
}

export function lessonMeta(lesson: Lesson, ctx: ContentLookup): string {
  switch (lesson.type) {
    case 'theory':
      return 'Theory';
    case 'video':
      return lesson.video?.duration ? `Video · ${lesson.video.duration}` : 'Video';
    case 'resource': {
      const files = lesson.resources ?? [];
      if (files.length === 1) return `${files[0]!.kind.toUpperCase()} · ${files[0]!.name}`;
      return `Resource · ${files.length} files`;
    }
    case 'game': {
      const g = ctx.games.find((x) => x.id === lesson.gameId);
      return g ? `Game · ${templateName(g.templateId)}` : 'Game · not configured';
    }
    case 'quiz': {
      const q = ctx.quizzes.find((x) => x.id === lesson.quizId);
      return q ? `Quiz · ${q.questionIds.length} questions` : 'Quiz · not configured';
    }
  }
}

export function templateName(id: string): string {
  return (
    {
      'match-pairs': 'Match Pairs',
      'drag-drop': 'Drag and Drop',
      'memory-cards': 'Memory Cards',
      'math-challenge': 'Math Challenge',
      'word-puzzle': 'Word Puzzle',
      'quiz-challenge': 'Quiz Challenge',
    } as Record<string, string>
  )[id] ?? id;
}

export function allLessons(chapters: CourseChapter[]): Lesson[] {
  return chapters.flatMap((c) => c.lessons);
}

export function courseCompleteness(course: Pick<Course, 'chapters'>, ctx: ContentLookup): number {
  const lessons = allLessons(course.chapters);
  if (lessons.length === 0) return 0;
  const done = lessons.filter((l) => lessonHasContent(l, ctx)).length;
  return Math.round((done / lessons.length) * 100);
}

const JOURNEY: { type: LessonType; label: string }[] = [
  { type: 'theory', label: 'theory' },
  { type: 'video', label: 'video' },
  { type: 'game', label: 'practice game' },
  { type: 'quiz', label: 'quiz' },
];

/** Chapters that skip a journey step. Recommendation only; never blocks saving or submitting. */
export function journeyGaps(chapters: CourseChapter[]): { chapterIndex: number; title: string; missing: string[] }[] {
  return chapters
    .map((c, i) => ({
      chapterIndex: i + 1,
      title: c.title,
      missing: JOURNEY.filter((j) => !c.lessons.some((l) => l.type === j.type)).map((j) => j.label),
    }))
    .filter((g) => g.missing.length > 0);
}

export function formatGap(g: { chapterIndex: number; missing: string[] }): string {
  const list =
    g.missing.length === 1
      ? g.missing[0]
      : `${g.missing.slice(0, -1).join(', ')} or ${g.missing[g.missing.length - 1]}`;
  return `Chapter ${g.chapterIndex} has no ${list} yet.`;
}

export interface CheckResult {
  id: string;
  label: string;
  ok: boolean;
  blocking: boolean;
  detail?: string;
}

/** Pre-submit checks. Blocking failures stop submit; journey gaps are warnings only. */
export function preSubmitChecks(course: Pick<Course, 'chapters'>, ctx: ContentLookup): CheckResult[] {
  const lessons = allLessons(course.chapters);
  const noContent = lessons.filter((l) => !lessonHasContent(l, ctx));
  const videosNoCaptions = lessons.filter((l) => l.type === 'video' && !l.video?.captionsFile);
  const imgMissing = lessons.reduce((n, l) => n + (l.type === 'theory' ? imagesMissingAlt(l.theoryHtml) : 0), 0);
  const quizLessons = lessons.filter((l) => l.type === 'quiz');
  const badQuestions: string[] = [];
  for (const l of quizLessons) {
    const quiz = ctx.quizzes.find((q) => q.id === l.quizId);
    for (const qid of quiz?.questionIds ?? []) {
      const q = ctx.questions.find((x) => x.id === qid);
      if (!q || !questionHasCorrectAnswer(q)) badQuestions.push(`${l.title}: ${qid}`);
    }
  }
  const gaps = journeyGaps(course.chapters);
  return [
    {
      id: 'chapters',
      label: 'Course has at least one chapter with a lesson',
      ok: lessons.length > 0,
      blocking: true,
    },
    {
      id: 'content',
      label: 'All lessons have a title and content',
      ok: noContent.length === 0,
      blocking: true,
      detail: noContent.length ? `Incomplete: ${noContent.map((l) => l.title || 'Untitled lesson').join(', ')}` : undefined,
    },
    {
      id: 'captions',
      label: 'Videos have captions',
      ok: videosNoCaptions.length === 0,
      blocking: true,
      detail: videosNoCaptions.length ? `Missing captions: ${videosNoCaptions.map((l) => l.title).join(', ')}` : undefined,
    },
    {
      id: 'alt',
      label: 'Images have alt text',
      ok: imgMissing === 0,
      blocking: true,
      detail: imgMissing ? `${imgMissing} image(s) without alt text` : undefined,
    },
    {
      id: 'answers',
      label: 'Every quiz question has a correct answer',
      ok: badQuestions.length === 0,
      blocking: true,
      detail: badQuestions.length ? `Fix: ${badQuestions.join(', ')}` : undefined,
    },
    {
      id: 'journey',
      label: 'Every chapter follows Theory → Video → Practice game → Quiz',
      ok: gaps.length === 0,
      blocking: false,
      detail: gaps.length ? gaps.map(formatGap).join(' ') + ' Recommended, not required.' : undefined,
    },
  ];
}

export function isEditable(status: Course['status']): boolean {
  return status === 'Draft' || status === 'Changes requested';
}
