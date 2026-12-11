/**
 * End-to-end service flows through the real MSW handlers and persisted mock db.
 * These cover the acceptance checks that do not need a browser.
 */
import { describe, expect, it } from 'vitest';
import { useDb } from '@/mocks/db';
import { authService } from '@/modules/auth/service';
import { courseService } from '@/modules/courses/service';
import { gameService } from '@/modules/games/service';
import { emptyConfig, starterConfig, validateGame, DEFAULT_SETTINGS } from '@/modules/games/templates';
import { mediaService } from '@/modules/media/service';
import { questionService } from '@/modules/question-bank/service';
import { quizService } from '@/modules/quizzes/service';
import { reviewService } from '@/modules/reviews/service';
import { ApiError } from '@/services/http';
import { questionProblem } from '@/utils/course';
import { signInAs } from './utils';

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

async function expectApiError(p: Promise<unknown>, status: number, msg?: RegExp) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(status);
  if (msg) expect((err as ApiError).message).toMatch(msg);
}

describe('sign in', () => {
  it('signs in Priya with the demo password', async () => {
    const res = await authService.login('content-creator', 'ALS-CC-001', 'Creator@123');
    expect(res.creator.name).toBe('Priya Raman');
    expect(res.mustChangePassword).toBe(false);
    expect(res.creator).not.toHaveProperty('password');
  });
  it('rejects a wrong password and a suspended account', async () => {
    await expectApiError(authService.login('content-creator', 'ALS-CC-001', 'nope'), 401);
    await expectApiError(authService.login('content-creator', 'ALS-CC-004', 'Creator@123'), 403, /suspended/i);
  });
  it('requires a new password for a first-time account, then signs in with it', async () => {
    const first = await authService.login('content-creator', 'ALS-CC-005', 'Temp@123');
    expect(first.mustChangePassword).toBe(true);
    await expectApiError(authService.setFirstPassword(first.creator.id, 'short'), 422);
    await authService.setFirstPassword(first.creator.id, 'Brand-new1');
    const again = await authService.login('content-creator', 'ALS-CC-005', 'Brand-new1');
    expect(again.mustChangePassword).toBe(false);
  });
});

describe('course → review → publish', () => {
  it('creates a course, blocks an empty submit, then runs the full review loop', async () => {
    await signInAs();
    const c = await courseService.create({ classNo: 4, syllabusChapterId: 'SYL-MATH-4-06', title: 'Test Fractions', description: 'Test' });
    expect(c.id).toMatch(/^CRS-\d{4}$/);
    expect(c.status).toBe('Draft');

    await expectApiError(courseService.submit(c.id, ''), 422, /blocking/i);

    const now = new Date().toISOString();
    const saved = await courseService.update(c.id, {
      chapters: [{ id: 'tmp-ch-1', title: 'Halves', lessons: [{ id: 'tmp-lsn-1', type: 'theory', title: 'What is a half?', estMinutes: 5, updatedAt: now, theoryHtml: '<p>Two equal parts.</p>' }] }],
    });
    expect(saved.chapters[0]!.id).toMatch(/^CH-/);
    expect(saved.chapters[0]!.lessons[0]!.id).toMatch(/^LSN-/);

    const { submission } = await courseService.submit(c.id, 'Ready');
    expect(submission.status).toBe('Submitted');
    expect((await courseService.get(c.id)).status).toBe('Submitted');
    await expectApiError(courseService.update(c.id, { title: 'Edit while locked' }), 409);

    await tick(); // simulated reviewer pickup (0 ms in tests)
    expect((await courseService.get(c.id)).status).toBe('In review');

    await reviewService.simulateDecision(submission.id, 'changes', 'Add an example.', ['Add a worked example.']);
    const afterChanges = await courseService.get(c.id);
    expect(afterChanges.status).toBe('Changes requested');
    expect(afterChanges.version).toBe(submission.version + 1);
    const detail = await reviewService.get(submission.id);
    expect(detail.comments).toHaveLength(1);
    await reviewService.resolve(submission.id, detail.comments[0]!.id);
    expect((await reviewService.get(submission.id)).comments[0]!.status).toBe('Resolved');

    const second = await courseService.submit(c.id, 'Fixed');
    await tick();
    await reviewService.simulateDecision(second.submission.id, 'approve');
    const live = await courseService.get(c.id);
    expect(live.status).toBe('Published');
    expect(live.liveVersion).toBe(second.submission.version);
    expect(live.availableForPackages).toBe(true);
  });

  it('withdraws a submission back to Draft', async () => {
    await signInAs();
    // CRS-0001 is seeded In review.
    const res = await courseService.withdraw('CRS-0001');
    expect(res.status).toBe('Draft');
    const subs = await reviewService.list();
    expect(subs.find((s) => s.courseId === 'CRS-0001' && s.version === res.version)?.status).toBe('Withdrawn');
  });
});

describe('games', () => {
  it('validates pair limits before saving', () => {
    expect(validateGame('Halves', 'match-pairs', emptyConfig()).join(' ')).toMatch(/between 4 and 10 pairs/);
    expect(validateGame('Halves', 'match-pairs', starterConfig('match-pairs'))).toEqual([]);
    expect(validateGame('', 'match-pairs', starterConfig('match-pairs'))).toContain('Give the activity a title.');
  });
  it('blocks game configuration for an account without the permission', async () => {
    await signInAs('ALS-CC-003');
    await expectApiError(
      gameService.create({ templateId: 'match-pairs', title: 'X', classNo: 1, config: starterConfig('match-pairs'), settings: DEFAULT_SETTINGS, status: 'Draft' }),
      403,
    );
  });
});

describe('quizzes and question bank', () => {
  it('refuses to mark a quiz Ready while a question is invalid, and accepts it once fixed', async () => {
    await signInAs();
    const db = useDb.getState().db;
    const bad = db.questions.find((q) => q.creatorId === 'ALS-CC-001' && questionProblem(q));
    expect(bad, 'seed has a faulty question').toBeTruthy();
    const quiz = db.quizzes.find((z) => z.questionIds.includes(bad!.id))!;
    await expectApiError(quizService.update(quiz.id, { status: 'Ready' }), 422, /Fix question/);
    expect((await quizService.get(quiz.id)).status).not.toBe('Ready');

    const fixedOptions = bad!.options.map((o, i) => ({ ...o, correct: i === bad!.options.findIndex((x) => x.correct) }));
    await questionService.update(bad!.id, { options: fixedOptions });
    const ok = await quizService.update(quiz.id, { status: 'Ready' });
    expect(ok.status).toBe('Ready');
  });

  it('saves a new question to the bank and attaches it to the quiz', async () => {
    await signInAs();
    const quiz = (await quizService.list())[0]!;
    const q = await questionService.create({
      quizId: quiz.id, classNo: quiz.classNo, syllabusChapterId: quiz.syllabusChapterId ?? 'SYL-MATH-4-06', type: 'true-false', text: 'A half is 1 of 2 equal parts.',
      options: [{ id: 'a', text: 'True', correct: true }, { id: 'b', text: 'False', correct: false }], answer: '', pairs: [], order: [], marks: 1, explanation: '', difficulty: 'Easy', bloom: 'Remember', status: 'Draft',
    });
    expect(q.id).toMatch(/^Q-\d{4}$/);
    expect((await quizService.get(quiz.id)).questionIds).toContain(q.id);
    await expectApiError(questionService.remove(q.id), 409, /Used in 1/);
  });
});

describe('media', () => {
  it('blocks deleting a file used in a published course', async () => {
    await signInAs();
    const list = await mediaService.list();
    const usedLive = list.find((m) => m.usage.some((u) => u.published));
    expect(usedLive).toBeTruthy();
    await expectApiError(mediaService.remove(usedLive!.id), 409, /published course/);
    const unused = list.find((m) => m.usage.length === 0 && m.status === 'Ready')!;
    await mediaService.remove(unused.id);
    expect((await mediaService.list()).some((m) => m.id === unused.id)).toBe(false);
  });
});

describe('mock error mode', () => {
  it('fails GET requests when ?mockError=1 is in the URL', async () => {
    await signInAs();
    window.history.replaceState(null, '', '/courses?mockError=1');
    await expectApiError(courseService.list(), 500);
  });
});
