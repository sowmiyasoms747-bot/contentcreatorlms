import { delay, http, HttpResponse, type HttpHandler } from 'msw';
import type {
  Course,
  CourseChapter,
  Creator,
  Db,
  GameActivity,
  MediaItem,
  PublicCreator,
  Question,
  Quiz,
  SearchResult,
  Submission,
} from '@/types';
import { nextId } from '@/utils/ids';
import { seeded } from '@/utils/random';
import {
  allLessons,
  courseCompleteness,
  isEditable,
  lessonHasContent,
  preSubmitChecks,
  questionProblem,
  type ContentLookup,
} from '@/utils/course';
import { useDb } from './db';
import { invalidate } from '@/store/queryBus';

import { demoConfig } from '@/config';

const API = '/api';
const isTest = import.meta.env.MODE === 'test';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

interface Ctx {
  db: Db;
  me: Creator;
  params: Record<string, string>;
  body: Record<string, unknown>;
  url: URL;
}

type Method = 'get' | 'post' | 'patch' | 'delete';

function route(method: Method, path: string, fn: (ctx: Ctx) => unknown, opts: { auth?: boolean } = {}): HttpHandler {
  const auth = opts.auth ?? true;
  return http[method](`${API}${path}`, async ({ request, params }) => {
    if (!isTest) await delay(300 + Math.round(Math.random() * 300));
    if (method === 'get' && request.headers.get('x-mock-error') === '1') {
      return HttpResponse.json({ message: 'Simulated API error (?mockError=1).' }, { status: 500 });
    }
    const url = new URL(request.url);
    let body: Record<string, unknown> = {};
    if (method !== 'get' && method !== 'delete') {
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        body = {};
      }
    }
    const creatorId = request.headers.get('x-creator-id') ?? '';
    try {
      const state = useDb.getState();
      const run = (db: Db) => {
        const me = db.creators.find((c) => c.id === creatorId);
        if (auth && !me) throw new HttpError(401, 'Your session has ended. Sign in again.');
        if (auth && me && me.status === 'Suspended') throw new HttpError(403, 'Your account is suspended. Contact your Super Admin.');
        return fn({ db, me: me as Creator, params: params as Record<string, string>, body, url });
      };
      const result = method === 'get' ? run(state.db) : state.mutate(run);
      return HttpResponse.json(result ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return HttpResponse.json({ message: e.message, details: e.details }, { status: e.status });
      console.error(e);
      return HttpResponse.json({ message: 'Unexpected mock error.' }, { status: 500 });
    }
  });
}

// ------------------------------------------------------------------ helpers
const nowIso = () => new Date().toISOString();
const pub = (c: Creator): PublicCreator => {
  const { password: _p, ...rest } = c;
  return rest;
};
const lookup = (db: Db): ContentLookup => ({ games: db.games, quizzes: db.quizzes, questions: db.questions, media: db.media });

function curriculumFor(db: Db, me: Creator) {
  const c = db.curricula.find((x) => x.board === me.board && x.subject === me.subject);
  if (!c) throw new HttpError(404, 'No curriculum found for your allocation.');
  return c;
}

function ownCourse(db: Db, me: Creator, id: string): Course {
  const c = db.courses.find((x) => x.id === id && x.creatorId === me.id);
  if (!c) throw new HttpError(404, `Course ${id} was not found.`);
  return c;
}

function log(db: Db, me: Creator, action: string, target: string) {
  db.activity.unshift({ id: nextId('ACT', db.activity.map((a) => a.id)), creatorId: me.id, at: nowIso(), action, target });
  db.activity = db.activity.slice(0, 200);
}

function notify(db: Db, creatorId: string, n: Omit<Db['notifications'][number], 'id' | 'creatorId' | 'at' | 'read'>) {
  db.notifications.unshift({ ...n, id: nextId('NTF', db.notifications.map((x) => x.id)), creatorId, at: nowIso(), read: false });
}

function requirePerm(me: Creator, key: keyof Creator['permissions'], label: string) {
  if (!me.permissions[key]) throw new HttpError(403, `${label} is not granted for your account. Ask your Super Admin.`);
}

function assertAllocated(me: Creator, classNo: number) {
  if (!me.classes.includes(classNo)) throw new HttpError(403, `Class ${classNo} is outside your allocation.`);
}

function courseSummary(db: Db, c: Course) {
  const lessons = allLessons(c.chapters);
  const ctx = lookup(db);
  const latestSub = db.submissions.filter((s) => s.courseId === c.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return {
    ...c,
    lessonCount: lessons.length,
    completeLessons: lessons.filter((l) => lessonHasContent(l, ctx)).length,
    completeness: courseCompleteness(c, ctx),
    games: lessons.filter((l) => l.type === 'game').length,
    quizzes: lessons.filter((l) => l.type === 'quiz').length,
    latestSubmissionId: latestSub?.id,
    openComments: latestSub?.comments.filter((x) => x.status === 'Open').length ?? 0,
  };
}


function mediaUsage(db: Db, mediaId: string) {
  const uses: { courseId: string; courseTitle: string; lessonId?: string; lessonTitle: string; published: boolean }[] = [];
  for (const c of db.courses) {
    if (c.coverImage === mediaId) uses.push({ courseId: c.id, courseTitle: c.title, lessonTitle: 'Course cover', published: !!c.liveVersion });
    for (const l of allLessons(c.chapters)) {
      const used = l.video?.mediaIds.includes(mediaId) || l.resources?.some((r) => r.mediaId === mediaId);
      if (used) uses.push({ courseId: c.id, courseTitle: c.title, lessonId: l.id, lessonTitle: l.title, published: !!c.liveVersion });
    }
  }
  return uses;
}

function questionUsedIn(db: Db, qid: string) {
  return db.quizzes.filter((z) => z.questionIds.includes(qid)).length;
}

function cloneChapters(db: Db, chapters: CourseChapter[]): CourseChapter[] {
  const chIds = db.courses.flatMap((c) => c.chapters.map((x) => x.id));
  const lIds = db.courses.flatMap((c) => allLessons(c.chapters).map((x) => x.id));
  return chapters.map((chp) => {
    const id = nextId('CH', chIds);
    chIds.push(id);
    return {
      ...structuredClone(chp),
      id,
      lessons: chp.lessons.map((l) => {
        const lid = nextId('LSN', lIds);
        lIds.push(lid);
        return { ...structuredClone(l), id: lid };
      }),
    };
  });
}

function ensureStats(c: Course) {
  if (c.stats) return;
  const r = seeded(c.id);
  c.stats = {
    learners: 200 + Math.round(r() * 600),
    schools: 2 + Math.round(r() * 4),
    rating: Math.round((4 + r() * 0.8) * 10) / 10,
    completion: 40 + Math.round(r() * 30),
    avgScore: 65 + Math.round(r() * 20),
    gamesPlayed: 300 + Math.round(r() * 900),
    journey: { theory: 85 + Math.round(r() * 10), video: 70 + Math.round(r() * 15), game: 55 + Math.round(r() * 15), quiz: 45 + Math.round(r() * 15) },
  };
}

// In-memory upload simulations. Seeded or reloaded items in progress resume when the library is listed.
const activeUploads = new Set<string>();
function simulateUpload(mediaId: string) {
  if (activeUploads.has(mediaId)) return;
  activeUploads.add(mediaId);
  const tick = () => {
    const db = useDb.getState().db;
    const m = db.media.find((x) => x.id === mediaId);
    if (!m || (m.status !== 'Uploading' && m.status !== 'Processing')) {
      activeUploads.delete(mediaId);
      return;
    }
    if (m.status === 'Uploading') {
      useDb.getState().mutate((d) => {
        const mm = d.media.find((x) => x.id === mediaId)!;
        mm.progress = Math.min(100, (mm.progress ?? 0) + 18 + Math.round(Math.random() * 12));
        if (mm.progress >= 100) {
          mm.status = mm.type === 'video' || mm.type === 'scorm' ? 'Processing' : 'Ready';
          mm.progress = undefined;
        }
      });
      invalidate();
      setTimeout(tick, 450);
    } else if (m.status === 'Processing') {
      setTimeout(() => {
        useDb.getState().mutate((d) => {
          const mm = d.media.find((x) => x.id === mediaId);
          if (mm && mm.status === 'Processing') mm.status = 'Ready';
        });
        activeUploads.delete(mediaId);
        invalidate();
      }, 1800);
    }
  };
  setTimeout(tick, 350);
}

function promoteToInReview(subId: string) {
  setTimeout(
    () => {
      useDb.getState().mutate((d) => {
        const s = d.submissions.find((x) => x.id === subId);
        if (!s || s.status !== 'Submitted') return;
        s.status = 'In review';
        const c = d.courses.find((x) => x.id === s.courseId);
        if (c && c.status === 'Submitted') c.status = 'In review';
        const v = c?.versions.find((x) => x.version === s.version);
        if (v) v.status = 'In review';
        notify(d, s.creatorId, {
          category: 'reviews', tone: 'warning', title: `${c?.title ?? 'Course'} v${s.version} is in review`,
          detail: `${s.reviewerName} picked up your submission (simulated).`, link: `/reviews/${s.id}`,
        });
      });
      invalidate();
    },
    isTest ? 0 : demoConfig.autoPickupSeconds * 1000,
  );
}

// ----------------------------------------------------------------- handlers
export const handlers: HttpHandler[] = [
  // ---------------------------------------------------------------- auth
  route(
    'post',
    '/auth/login',
    ({ db, body }) => {
      const role = String(body.role ?? '');
      if (role !== 'content-creator') throw new HttpError(400, 'This sign-in is for Content Creators. Other roles open their own portals.');
      const userId = String(body.userId ?? '').trim().toLowerCase();
      const c = db.creators.find((x) => x.id.toLowerCase() === userId || x.email.toLowerCase() === userId);
      if (!c) throw new HttpError(401, 'Wrong User ID or password. Check both and try again.');
      if (c.status === 'Suspended') throw new HttpError(403, 'Your account is suspended. Contact your Super Admin.');
      if (c.password !== body.password) throw new HttpError(401, 'Wrong User ID or password. Check both and try again.');
      if (c.mustChangePassword) return { creator: pub(c), mustChangePassword: true };
      c.lastLoginAt = nowIso();
      return { creator: pub(c), mustChangePassword: false };
    },
    { auth: false },
  ),
  route(
    'post',
    '/auth/first-password',
    ({ db, body }) => {
      const c = db.creators.find((x) => x.id === body.creatorId);
      if (!c || !c.mustChangePassword) throw new HttpError(400, 'No pending first-time password for this account.');
      const pw = String(body.password ?? '');
      if (pw.length < 8 || !/[A-Z]/.test(pw) || !/\d/.test(pw)) throw new HttpError(422, 'Password does not meet the rules.');
      c.password = pw;
      c.mustChangePassword = false;
      c.status = 'Active';
      c.lastLoginAt = nowIso();
      return { creator: pub(c) };
    },
    { auth: false },
  ),
  route('post', '/auth/forgot', () => ({ message: 'If that ID exists, a reset link was sent (simulated, no email is sent).' }), { auth: false }),
  route('post', '/auth/change-password', ({ db, me, body }) => {
    const c = db.creators.find((x) => x.id === me.id)!;
    if (c.password !== body.current) throw new HttpError(422, 'Current password is wrong.');
    const pw = String(body.next ?? '');
    if (pw.length < 8 || !/[A-Z]/.test(pw) || !/\d/.test(pw)) throw new HttpError(422, 'New password does not meet the rules.');
    c.password = pw;
    log(db, me, 'Changed password', 'Account');
    notify(db, me.id, { category: 'system', tone: 'neutral', title: 'Password changed', detail: 'Your password was changed just now.', link: '/settings/security' });
    return { ok: true };
  }),

  // ------------------------------------------------------------ profile
  route('get', '/me', ({ me }) => pub(me)),
  route('patch', '/me', ({ db, me, body }) => {
    const c = db.creators.find((x) => x.id === me.id)!;
    for (const k of ['name', 'displayName', 'mobile', 'bio', 'photo'] as const) {
      if (typeof body[k] === 'string') (c as unknown as Record<string, unknown>)[k] = body[k];
    }
    log(db, me, 'Updated profile', c.name);
    return pub(c);
  }),
  route('get', '/preferences', ({ db, me }) => db.preferences.find((p) => p.creatorId === me.id)),
  route('patch', '/preferences', ({ db, me, body }) => {
    const p = db.preferences.find((x) => x.creatorId === me.id)!;
    if (body.notifications) p.notifications = { ...p.notifications, ...(body.notifications as object) };
    if (body.editor) p.editor = { ...p.editor, ...(body.editor as object) };
    if (typeof body.twoStep === 'boolean') p.twoStep = body.twoStep;
    log(db, me, 'Updated preferences', 'Settings');
    return p;
  }),
  route('get', '/sessions', ({ db, me }) => db.sessions.filter((s) => s.creatorId === me.id)),
  route('delete', '/sessions/:id', ({ db, me, params }) => {
    db.sessions = db.sessions.filter((s) => !(s.id === params.id && s.creatorId === me.id && !s.current));
    log(db, me, 'Signed out a session', params.id!);
  }),
  route('get', '/activity', ({ db, me }) => db.activity.filter((a) => a.creatorId === me.id)),

  // --------------------------------------------------------- curriculum
  route('get', '/curriculum', ({ db, me }) => curriculumFor(db, me)),
  route('get', '/templates', ({ db }) => db.templates),
  route('post', '/allocation-requests', ({ db, me, body }) => {
    const reason = String(body.reason ?? '').trim();
    if (reason.length < 10) throw new HttpError(422, 'Give a reason of at least 10 characters.');
    const req = {
      id: nextId('REQ', db.allocationRequests.map((r) => r.id)), creatorId: me.id,
      classes: (body.classes as number[]) ?? [], subjects: (body.subjects as string[]) ?? [], reason, at: nowIso(),
    };
    db.allocationRequests.unshift(req);
    log(db, me, 'Requested allocation change', reason.slice(0, 60));
    return req;
  }),

  // ------------------------------------------------------------ courses
  route('get', '/courses', ({ db, me }) => db.courses.filter((c) => c.creatorId === me.id).map((c) => courseSummary(db, c))),
  route('get', '/courses/:id', ({ db, me, params }) => courseSummary(db, ownCourse(db, me, params.id!))),
  route('post', '/courses', ({ db, me, body }) => {
    requirePerm(me, 'createCourses', 'Create courses');
    const classNo = Number(body.classNo);
    assertAllocated(me, classNo);
    const cur = curriculumFor(db, me);
    const chapter = cur.chapters.find((c) => c.id === body.syllabusChapterId && c.classNo === classNo);
    if (!chapter) throw new HttpError(422, 'Choose a chapter from the approved syllabus for that class.');
    const title = String(body.title ?? '').trim();
    if (!title) throw new HttpError(422, 'Title is required.');
    if (db.courses.some((c) => c.creatorId === me.id && c.classNo === classNo && c.title.toLowerCase() === title.toLowerCase())) {
      throw new HttpError(422, `You already have a Class ${classNo} course called “${title}”.`);
    }
    const id = nextId('CRS', db.courses.map((c) => c.id));
    const chId = nextId('CH', db.courses.flatMap((c) => c.chapters.map((x) => x.id)));
    const course: Course = {
      id, creatorId: me.id, title, description: String(body.description ?? ''), board: me.board, subject: me.subject,
      classNo, syllabusChapterId: chapter.id, coverColor: ['#1650D8', '#0F7B4F', '#8A5300', '#5B3DB8', '#C0262D'][db.courses.length % 5]!,
      coverImage: (body.coverImage as string) || undefined, status: 'Draft', version: 0, availableForPackages: false,
      chapters: [{ id: chId, title: chapter.title, lessons: [] }],
      versions: [{ version: 0, status: 'Draft', at: nowIso(), note: 'Created' }],
      createdAt: nowIso(), updatedAt: nowIso(),
    };
    db.courses.unshift(course);
    log(db, me, 'Created course', title);
    return courseSummary(db, course);
  }),
  route('patch', '/courses/:id', ({ db, me, params, body }) => {
    const c = ownCourse(db, me, params.id!);
    if (!isEditable(c.status)) throw new HttpError(409, `This version is ${c.status.toLowerCase()} and read-only.`);
    if (typeof body.title === 'string') {
      const t = body.title.trim();
      if (!t) throw new HttpError(422, 'Title is required.');
      if (db.courses.some((x) => x.id !== c.id && x.creatorId === me.id && x.classNo === c.classNo && x.title.toLowerCase() === t.toLowerCase())) {
        throw new HttpError(422, `You already have a Class ${c.classNo} course called “${t}”.`);
      }
      c.title = t;
    }
    if (typeof body.description === 'string') c.description = body.description;
    if (Array.isArray(body.chapters)) {
      const chapters = body.chapters as CourseChapter[];
      // Assign real ids to any new chapter/lesson rows created client-side.
      const chIds = db.courses.flatMap((x) => x.chapters.map((y) => y.id));
      const lIds = db.courses.flatMap((x) => allLessons(x.chapters).map((y) => y.id));
      for (const chp of chapters) {
        if (!/^CH-\d+$/.test(chp.id)) {
          chp.id = nextId('CH', chIds);
          chIds.push(chp.id);
        }
        for (const l of chp.lessons) {
          if (!/^LSN-\d+$/.test(l.id)) {
            l.id = nextId('LSN', lIds);
            lIds.push(l.id);
          }
        }
      }
      c.chapters = chapters;
      // keep game/quiz back-links in sync
      for (const l of allLessons(chapters)) {
        if (l.gameId) {
          const g = db.games.find((x) => x.id === l.gameId);
          if (g) Object.assign(g, { courseId: c.id, lessonId: l.id });
        }
        if (l.quizId) {
          const z = db.quizzes.find((x) => x.id === l.quizId);
          if (z) Object.assign(z, { courseId: c.id, lessonId: l.id });
        }
      }
    }
    if (typeof body.lastEditedLessonId === 'string') c.lastEditedLessonId = body.lastEditedLessonId;
    c.updatedAt = nowIso();
    const v = c.versions.find((x) => x.version === c.version);
    if (v) v.at = c.updatedAt;
    if (body.logAction) log(db, me, String(body.logAction), c.title);
    return courseSummary(db, c);
  }),
  route('post', '/courses/:id/duplicate', ({ db, me, params }) => {
    requirePerm(me, 'createCourses', 'Create courses');
    const src = ownCourse(db, me, params.id!);
    let title = `Copy of ${src.title}`;
    let i = 2;
    while (db.courses.some((x) => x.creatorId === me.id && x.classNo === src.classNo && x.title === title)) title = `Copy of ${src.title} (${i++})`;
    const course: Course = {
      ...structuredClone(src), id: nextId('CRS', db.courses.map((c) => c.id)), title, status: 'Draft', version: 0,
      liveVersion: undefined, availableForPackages: false, stats: undefined, chapters: cloneChapters(db, src.chapters),
      versions: [{ version: 0, status: 'Draft', at: nowIso(), note: `Duplicated from ${src.id}` }], createdAt: nowIso(), updatedAt: nowIso(),
    };
    db.courses.unshift(course);
    log(db, me, 'Duplicated course', `${src.title} → ${title}`);
    return courseSummary(db, course);
  }),
  route('delete', '/courses/:id', ({ db, me, params }) => {
    const c = ownCourse(db, me, params.id!);
    if (c.status !== 'Draft' || c.liveVersion) throw new HttpError(409, 'Only drafts that were never published can be deleted.');
    db.courses = db.courses.filter((x) => x.id !== c.id);
    for (const g of db.games) if (g.courseId === c.id) Object.assign(g, { courseId: undefined, lessonId: undefined });
    for (const z of db.quizzes) if (z.courseId === c.id) Object.assign(z, { courseId: undefined, lessonId: undefined });
    log(db, me, 'Deleted draft', c.title);
  }),
  route('post', '/courses/:id/new-version', ({ db, me, params }) => {
    const c = ownCourse(db, me, params.id!);
    if (c.status !== 'Published') throw new HttpError(409, 'A new version can only be started from a published course.');
    c.version += 1;
    c.status = 'Draft';
    c.versions.unshift({ version: c.version, status: 'Draft', at: nowIso(), note: `Started from live v${c.liveVersion}` });
    log(db, me, 'Started new version', `${c.title} v${c.version}`);
    return courseSummary(db, c);
  }),
  route('post', '/courses/:id/restore', ({ db, me, params, body }) => {
    const c = ownCourse(db, me, params.id!);
    const v = c.versions.find((x) => x.version === Number(body.version));
    if (!v?.snapshot) throw new HttpError(404, 'That version has no saved content to restore.');
    if (c.status === 'In review' || c.status === 'Submitted') throw new HttpError(409, 'Withdraw the submission before restoring a version.');
    if (c.status === 'Published') {
      c.version += 1;
      c.status = 'Draft';
      c.versions.unshift({ version: c.version, status: 'Draft', at: nowIso(), note: `Restored from v${v.version}` });
    } else {
      const cur = c.versions.find((x) => x.version === c.version);
      if (cur && cur.status === 'Draft') {
        cur.note = `Restored from v${v.version}`;
        cur.at = nowIso();
      } else {
        c.version = Math.max(...c.versions.map((x) => x.version)) + 1;
        c.status = 'Draft';
        c.versions.unshift({ version: c.version, status: 'Draft', at: nowIso(), note: `Restored from v${v.version}` });
      }
    }
    c.chapters = structuredClone(v.snapshot);
    c.updatedAt = nowIso();
    log(db, me, `Restored v${v.version}`, c.title);
    return courseSummary(db, c);
  }),
  route('post', '/courses/:id/submit', ({ db, me, params, body }) => {
    const c = ownCourse(db, me, params.id!);
    if (!isEditable(c.status)) throw new HttpError(409, `This course is ${c.status.toLowerCase()} and cannot be submitted.`);
    const checks = preSubmitChecks(c, lookup(db));
    const failing = checks.filter((x) => x.blocking && !x.ok);
    if (failing.length) throw new HttpError(422, 'Fix the blocking checks before submitting.', failing);
    if (c.version === 0) c.version = 1;
    const id = nextId('SUB', db.submissions.map((s) => s.id));
    const direct = me.permissions.publishDirectly;
    const sub: Submission = {
      id, courseId: c.id, creatorId: me.id, version: c.version, submittedAt: nowIso(), status: direct ? 'Published' : 'Submitted',
      reviewerId: 'ALS-SA-001', reviewerName: 'Ravi Anand', note: String(body.note ?? ''), comments: [], decidedAt: direct ? nowIso() : undefined,
    };
    db.submissions.unshift(sub);
    const existing = c.versions.find((x) => x.version === c.version);
    const entry = { version: c.version, status: (direct ? 'Published' : 'Submitted') as 'Published' | 'Submitted', at: nowIso(), note: sub.note || (direct ? 'Published directly' : 'Submitted for review'), submissionId: id, snapshot: structuredClone(c.chapters) };
    if (existing) Object.assign(existing, entry);
    else c.versions.unshift(entry);
    if (direct) {
      for (const v of c.versions) if (v.status === 'Published' && v.version !== c.version) v.status = 'Superseded';
      c.status = 'Published';
      c.liveVersion = c.version;
      c.availableForPackages = true;
      ensureStats(c);
      log(db, me, 'Published directly', `${c.title} v${c.version}`);
    } else {
      c.status = 'Submitted';
      log(db, me, 'Submitted for review', `${c.title} v${c.version}`);
      notify(db, me.id, { category: 'reviews', tone: 'info', title: `${c.title} v${c.version} sent to Super Admin`, detail: 'Sent to Super Admin (simulated). The version is locked until a decision.', link: `/reviews/${id}` });
      promoteToInReview(id);
    }
    c.updatedAt = nowIso();
    return { submission: sub, course: courseSummary(db, c) };
  }),
  route('post', '/courses/:id/withdraw', ({ db, me, params }) => {
    const c = ownCourse(db, me, params.id!);
    if (c.status !== 'Submitted' && c.status !== 'In review') throw new HttpError(409, 'Only a course in review can be withdrawn.');
    const sub = db.submissions.find((s) => s.courseId === c.id && s.version === c.version && (s.status === 'In review' || s.status === 'Submitted'));
    if (sub) {
      sub.status = 'Withdrawn';
      sub.decidedAt = nowIso();
    }
    c.status = 'Draft';
    const v = c.versions.find((x) => x.version === c.version);
    if (v) Object.assign(v, { status: 'Draft', note: 'Withdrawn from review · editing', at: nowIso() });
    log(db, me, 'Withdrew from review', `${c.title} v${c.version}`);
    return courseSummary(db, c);
  }),

  // -------------------------------------------------------- submissions
  route('get', '/submissions', ({ db, me }) =>
    db.submissions
      .filter((s) => s.creatorId === me.id)
      .map((s) => {
        const c = db.courses.find((x) => x.id === s.courseId);
        return { ...s, courseTitle: c?.title ?? 'Deleted course', classNo: c?.classNo ?? 0, courseStatus: c?.status, liveVersion: c?.liveVersion };
      }),
  ),
  route('get', '/submissions/:id', ({ db, me, params }) => {
    const s = db.submissions.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!s) throw new HttpError(404, `Submission ${params.id} was not found.`);
    const c = db.courses.find((x) => x.id === s.courseId);
    return { ...s, course: c ? courseSummary(db, c) : null };
  }),
  route('post', '/submissions/:id/comments/:cid/reply', ({ db, me, params, body }) => {
    const s = db.submissions.find((x) => x.id === params.id && x.creatorId === me.id);
    const cm = s?.comments.find((x) => x.id === params.cid);
    if (!cm) throw new HttpError(404, 'Comment not found.');
    const text = String(body.text ?? '').trim();
    if (!text) throw new HttpError(422, 'Write a reply first.');
    cm.replies.push({ authorName: me.name, text, at: nowIso() });
    log(db, me, 'Replied to comment', cm.location);
  }),
  route('post', '/submissions/:id/comments/:cid/resolve', ({ db, me, params, body }) => {
    const s = db.submissions.find((x) => x.id === params.id && x.creatorId === me.id);
    const cm = s?.comments.find((x) => x.id === params.cid);
    if (!cm) throw new HttpError(404, 'Comment not found.');
    cm.status = body.reopen ? 'Open' : 'Resolved';
    log(db, me, body.reopen ? 'Reopened comment' : 'Resolved comment', cm.location);
  }),
  // Dev-only: lets testers act as Super Admin without the Super Admin portal.
  route('post', '/submissions/:id/simulate-decision', ({ db, me, params, body }) => {
    const s = db.submissions.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!s) throw new HttpError(404, 'Submission not found.');
    if (s.status !== 'In review' && s.status !== 'Submitted') throw new HttpError(409, 'Only a submission in review can get a decision.');
    const c = db.courses.find((x) => x.id === s.courseId);
    if (!c) throw new HttpError(404, 'Course not found.');
    s.decidedAt = nowIso();
    const entry = c.versions.find((x) => x.version === s.version);
    if (body.decision === 'approve') {
      s.status = 'Published';
      for (const v of c.versions) if (v.status === 'Published') v.status = 'Superseded';
      if (entry) Object.assign(entry, { status: 'Published', note: `Approved by ${s.reviewerName} (simulated)` });
      c.status = 'Published';
      c.liveVersion = s.version;
      c.version = s.version;
      c.availableForPackages = true;
      ensureStats(c);
      notify(db, me.id, { category: 'reviews', tone: 'success', title: `${c.title} v${s.version} is published`, detail: 'Approved by Super Admin (simulated). Available for product packages.', link: `/reviews/${s.id}` });
    } else {
      const reason = String(body.reason ?? '').trim() || 'Some lessons need corrections before this can be published.';
      s.status = 'Changes requested';
      s.reason = reason;
      const lessons = allLessons(c.chapters);
      const target = lessons.find((l) => l.type === 'video') ?? lessons[0];
      const comments = (body.comments as string[] | undefined)?.filter(Boolean) ?? [
        'Please check the facts in this lesson and add a short summary at the end.',
      ];
      s.comments = comments.map((text, i) => ({
        id: `cm-${Date.now().toString(36)}-${i}`, authorId: s.reviewerId, authorName: s.reviewerName,
        location: target ? `Chapter ${c.chapters.findIndex((chp) => chp.lessons.some((l) => l.id === target.id)) + 1} · ${target.title}` : 'Course',
        lessonId: target?.id, text, status: 'Open' as const, at: nowIso(), replies: [],
      }));
      if (entry) Object.assign(entry, { status: 'Changes requested', note: `Changes requested by ${s.reviewerName} (simulated)` });
      c.version = s.version + 1;
      c.status = 'Changes requested';
      c.versions.unshift({ version: c.version, status: 'Draft', at: nowIso(), note: 'New draft after changes requested' });
      notify(db, me.id, { category: 'reviews', tone: 'error', title: `Changes requested: ${c.title} v${s.version}`, detail: `${s.reviewerName} left ${comments.length} comment(s) (simulated).`, link: `/reviews/${s.id}` });
    }
    c.updatedAt = nowIso();
    return s;
  }),

  // -------------------------------------------------------------- games
  route('get', '/games', ({ db, me }) =>
    db.games.filter((g) => g.creatorId === me.id).map((g) => ({ ...g, courseTitle: db.courses.find((c) => c.id === g.courseId)?.title })),
  ),
  route('get', '/games/:id', ({ db, me, params }) => {
    const g = db.games.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!g) throw new HttpError(404, `Activity ${params.id} was not found.`);
    return { ...g, courseTitle: db.courses.find((c) => c.id === g.courseId)?.title };
  }),
  route('post', '/games', ({ db, me, body }) => {
    requirePerm(me, 'configureGames', 'Configure games');
    const t = db.templates.find((x) => x.id === body.templateId);
    if (!t) throw new HttpError(422, 'Unknown template.');
    const classNo = Number(body.classNo);
    assertAllocated(me, classNo);
    if (!t.enabledBySuperAdmin || classNo < t.classMin || classNo > t.classMax) throw new HttpError(403, `${t.name} is not enabled for Class ${classNo}.`);
    const g: GameActivity = {
      id: nextId('GAME', db.games.map((x) => x.id)), creatorId: me.id, templateId: t.id, title: String(body.title ?? t.name),
      classNo, status: (body.status as 'Draft' | 'Ready') ?? 'Draft', config: body.config as GameActivity['config'],
      settings: body.settings as GameActivity['settings'], updatedAt: nowIso(),
    };
    db.games.unshift(g);
    linkLesson(db, me, body, (l) => (l.gameId = g.id), g);
    log(db, me, 'Created game activity', g.title);
    return g;
  }),
  route('patch', '/games/:id', ({ db, me, params, body }) => {
    requirePerm(me, 'configureGames', 'Configure games');
    const g = db.games.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!g) throw new HttpError(404, 'Activity not found.');
    for (const k of ['title', 'config', 'settings', 'status'] as const) if (body[k] !== undefined) (g as unknown as Record<string, unknown>)[k] = body[k];
    g.updatedAt = nowIso();
    linkLesson(db, me, body, (l) => (l.gameId = g.id), g);
    log(db, me, 'Saved game activity', g.title);
    return g;
  }),
  route('delete', '/games/:id', ({ db, me, params }) => {
    const g = db.games.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!g) throw new HttpError(404, 'Activity not found.');
    const usedLive = db.courses.some((c) => c.liveVersion && allLessons(c.chapters).some((l) => l.gameId === g.id));
    if (usedLive) throw new HttpError(409, 'Used in a published course. Remove it from the course first.');
    for (const c of db.courses) for (const l of allLessons(c.chapters)) if (l.gameId === g.id) l.gameId = undefined;
    db.games = db.games.filter((x) => x.id !== g.id);
    log(db, me, 'Deleted game activity', g.title);
  }),

  // ------------------------------------------------------------ quizzes
  route('get', '/quizzes', ({ db, me }) =>
    db.quizzes.filter((z) => z.creatorId === me.id).map((z) => ({
      ...z,
      courseTitle: db.courses.find((c) => c.id === z.courseId)?.title,
      marks: z.questionIds.reduce((n, id) => n + (db.questions.find((q) => q.id === id)?.marks ?? 0), 0),
    })),
  ),
  route('get', '/quizzes/:id', ({ db, me, params }) => {
    const z = db.quizzes.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!z) throw new HttpError(404, `Quiz ${params.id} was not found.`);
    return { ...z, courseTitle: db.courses.find((c) => c.id === z.courseId)?.title, questions: z.questionIds.map((id) => db.questions.find((q) => q.id === id)).filter(Boolean) };
  }),
  route('post', '/quizzes', ({ db, me, body }) => {
    requirePerm(me, 'quizzes', 'Quizzes and tests');
    const classNo = Number(body.classNo);
    assertAllocated(me, classNo);
    const z: Quiz = {
      id: nextId('QZ', db.quizzes.map((x) => x.id)), creatorId: me.id, title: String(body.title ?? 'Untitled quiz'), classNo,
      syllabusChapterId: body.syllabusChapterId as string | undefined, kind: (body.kind as Quiz['kind']) ?? 'practice', passMark: 60,
      timeLimit: '10 min', attempts: '2', shuffle: true, showAnswers: false, questionIds: [], status: 'Draft', updatedAt: nowIso(),
    };
    db.quizzes.unshift(z);
    linkLesson(db, me, body, (l) => (l.quizId = z.id), z);
    log(db, me, 'Created quiz', z.title);
    return z;
  }),
  route('patch', '/quizzes/:id', ({ db, me, params, body }) => {
    requirePerm(me, 'quizzes', 'Quizzes and tests');
    const z = db.quizzes.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!z) throw new HttpError(404, 'Quiz not found.');
    for (const k of ['title', 'kind', 'passMark', 'timeLimit', 'attempts', 'shuffle', 'showAnswers', 'questionIds'] as const) {
      if (body[k] !== undefined) (z as unknown as Record<string, unknown>)[k] = body[k];
    }
    if (body.status === 'Ready') {
      if (z.questionIds.length === 0) throw new HttpError(422, 'Add at least one question.');
      const bad = z.questionIds
        .map((id, i) => ({ i, q: db.questions.find((q) => q.id === id) }))
        .filter(({ q }) => !q || questionProblem(q));
      if (bad.length) throw new HttpError(422, `Fix question ${bad.map((b) => `Q${b.i + 1}`).join(', ')}: ${bad[0]!.q ? questionProblem(bad[0]!.q) : 'missing question'}`);
      z.status = 'Ready';
    } else if (body.status === 'Draft') z.status = 'Draft';
    z.updatedAt = nowIso();
    linkLesson(db, me, body, (l) => (l.quizId = z.id), z);
    log(db, me, 'Saved quiz', z.title);
    return z;
  }),
  route('delete', '/quizzes/:id', ({ db, me, params }) => {
    const z = db.quizzes.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!z) throw new HttpError(404, 'Quiz not found.');
    if (db.courses.some((c) => c.liveVersion && allLessons(c.chapters).some((l) => l.quizId === z.id))) {
      throw new HttpError(409, 'Used in a published course. Remove it from the course first.');
    }
    for (const c of db.courses) for (const l of allLessons(c.chapters)) if (l.quizId === z.id) l.quizId = undefined;
    db.quizzes = db.quizzes.filter((x) => x.id !== z.id);
    log(db, me, 'Deleted quiz', z.title);
  }),

  // ---------------------------------------------------------- questions
  route('get', '/questions', ({ db, me }) =>
    db.questions.filter((q) => q.creatorId === me.id).map((q) => ({ ...q, usedIn: questionUsedIn(db, q.id) })),
  ),
  route('post', '/questions', ({ db, me, body }) => {
    requirePerm(me, 'quizzes', 'Quizzes and tests');
    const q = makeQuestion(db, me, body);
    db.questions.unshift(q);
    if (body.quizId) {
      const z = db.quizzes.find((x) => x.id === body.quizId && x.creatorId === me.id);
      if (z && !z.questionIds.includes(q.id)) z.questionIds.push(q.id);
    }
    log(db, me, 'Created question', q.id);
    return { ...q, usedIn: questionUsedIn(db, q.id) };
  }),
  route('patch', '/questions/:id', ({ db, me, params, body }) => {
    requirePerm(me, 'quizzes', 'Quizzes and tests');
    const q = db.questions.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!q) throw new HttpError(404, 'Question not found.');
    for (const k of ['type', 'text', 'options', 'answer', 'pairs', 'order', 'marks', 'explanation', 'difficulty', 'bloom', 'status', 'classNo', 'syllabusChapterId'] as const) {
      if (body[k] !== undefined) (q as unknown as Record<string, unknown>)[k] = body[k];
    }
    if (q.classNo) assertAllocated(me, q.classNo);
    q.updatedAt = nowIso();
    return { ...q, usedIn: questionUsedIn(db, q.id) };
  }),
  route('delete', '/questions/:id', ({ db, me, params }) => {
    const q = db.questions.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!q) throw new HttpError(404, 'Question not found.');
    const used = questionUsedIn(db, q.id);
    if (used) throw new HttpError(409, `Used in ${used} quiz(zes). Remove it from them first.`);
    db.questions = db.questions.filter((x) => x.id !== q.id);
    log(db, me, 'Deleted question', q.id);
  }),
  route('post', '/questions/import', ({ db, me, body }) => {
    requirePerm(me, 'quizzes', 'Quizzes and tests');
    const rows = (body.rows as Record<string, unknown>[]) ?? [];
    const created: string[] = [];
    for (const r of rows) {
      const q = makeQuestion(db, me, r);
      db.questions.unshift(q);
      created.push(q.id);
    }
    log(db, me, 'Imported questions', `${created.length} from CSV`);
    return { created };
  }),

  // -------------------------------------------------------------- media
  route('get', '/media', ({ db, me }) => {
    const mine = db.media.filter((m) => m.creatorId === me.id);
    if (!isTest) for (const m of mine) if (m.status === 'Uploading' || m.status === 'Processing') simulateUpload(m.id);
    return mine.map((m) => ({ ...m, usage: mediaUsage(db, m.id) }));
  }),
  route('post', '/media', ({ db, me, body }) => {
    requirePerm(me, 'uploadMedia', 'Upload media');
    const files = (body.files as { name: string; type: MediaItem['type']; sizeMb: number }[]) ?? [];
    if (!files.length) throw new HttpError(422, 'Choose at least one file.');
    const ids = db.media.map((m) => m.id);
    const created = files.map((f) => {
      const id = nextId('MED', ids);
      ids.push(id);
      const m: MediaItem = { id, creatorId: me.id, name: f.name, type: f.type, sizeMb: f.sizeMb, status: 'Uploading', progress: 0, uploadedAt: nowIso() };
      db.media.unshift(m);
      simulateUpload(id);
      return m;
    });
    log(db, me, 'Uploaded media (simulated)', created.map((m) => m.name).join(', '));
    return created;
  }),
  route('patch', '/media/:id', ({ db, me, params, body }) => {
    const m = db.media.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!m) throw new HttpError(404, 'File not found.');
    if (body.replace) {
      requirePerm(me, 'uploadMedia', 'Upload media');
      const r = body.replace as { name: string; sizeMb: number };
      Object.assign(m, { name: r.name, sizeMb: r.sizeMb, status: 'Uploading', progress: 0, flaggedReason: undefined, uploadedAt: nowIso() });
      simulateUpload(m.id);
      log(db, me, 'Replaced media (simulated)', m.name);
    }
    if (typeof body.altText === 'string') m.altText = body.altText;
    return { ...m, usage: mediaUsage(db, m.id) };
  }),
  route('delete', '/media/:id', ({ db, me, params }) => {
    const m = db.media.find((x) => x.id === params.id && x.creatorId === me.id);
    if (!m) throw new HttpError(404, 'File not found.');
    const live = mediaUsage(db, m.id).filter((u) => u.published);
    if (live.length) throw new HttpError(409, `Used in a published course (${live[0]!.courseTitle}). Replace it instead.`);
    for (const c of db.courses) {
      for (const l of allLessons(c.chapters)) {
        if (l.video) l.video.mediaIds = l.video.mediaIds.filter((x) => x !== m.id);
        if (l.resources) l.resources = l.resources.filter((r) => r.mediaId !== m.id);
      }
      if (c.coverImage === m.id) c.coverImage = undefined;
    }
    db.media = db.media.filter((x) => x.id !== m.id);
    log(db, me, 'Deleted media', m.name);
  }),

  // ------------------------------------------------------ notifications
  route('get', '/notifications', ({ db, me }) => db.notifications.filter((n) => n.creatorId === me.id)),
  route('post', '/notifications/:id/read', ({ db, me, params }) => {
    const n = db.notifications.find((x) => x.id === params.id && x.creatorId === me.id);
    if (n) n.read = true;
  }),
  route('post', '/notifications/read-all', ({ db, me }) => {
    for (const n of db.notifications) if (n.creatorId === me.id) n.read = true;
  }),

  // ----------------------------------------------------------- insights
  route('get', '/dashboard', ({ db, me }) => {
    const courses = db.courses.filter((c) => c.creatorId === me.id).map((c) => courseSummary(db, c));
    const cur = curriculumFor(db, me);
    const lessons = courses.flatMap((c) => allLessons(c.chapters));
    const weekAgo = Date.now() - 7 * 864e5;
    const coverage = me.classes.map((cls) => {
      const chapters = cur.chapters.filter((c) => c.classNo === cls);
      const published = new Set(courses.filter((c) => c.classNo === cls && c.liveVersion).map((c) => c.syllabusChapterId));
      const started = new Set(courses.filter((c) => c.classNo === cls).map((c) => c.syllabusChapterId));
      const pct = (n: number) => (chapters.length ? Math.round((n / chapters.length) * 100) : 0);
      return { classNo: cls, chapters: chapters.length, published: pct(published.size), started: pct(started.size) };
    });
    const live = courses.filter((c) => c.liveVersion && c.stats);
    const learners = live.reduce((n, c) => n + c.stats!.learners, 0);
    const wavg = (k: 'completion' | 'avgScore') => (learners ? Math.round(live.reduce((n, c) => n + c.stats![k] * c.stats!.learners, 0) / learners) : 0);
    const continueCourse = [...courses].filter((c) => isEditable(c.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    let continueLesson: { id: string; title: string; type: string; chapterIndex: number; lessonIndex: number } | undefined;
    if (continueCourse) {
      continueCourse.chapters.forEach((chp, ci) =>
        chp.lessons.forEach((l, li) => {
          if (l.id === continueCourse.lastEditedLessonId) continueLesson = { id: l.id, title: l.title, type: l.type, chapterIndex: ci + 1, lessonIndex: li + 1 };
        }),
      );
    }
    const subs = db.submissions.filter((s) => s.creatorId === me.id);
    const attention = courses
      .filter((c) => c.status === 'Changes requested' || c.status === 'In review' || c.status === 'Submitted' || c.status === 'Published')
      .map((c) => {
        const s = subs.filter((x) => x.courseId === c.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
        return { course: c, submission: s };
      })
      .sort((a, b) => {
        const rank = (s: string) => (s === 'Changes requested' ? 0 : s === 'In review' || s === 'Submitted' ? 1 : 2);
        return rank(a.course.status) - rank(b.course.status) || (b.submission?.submittedAt ?? '').localeCompare(a.submission?.submittedAt ?? '');
      })
      .slice(0, 4);
    return {
      kpis: {
        courses: courses.length,
        published: courses.filter((c) => c.liveVersion).length,
        lessons: lessons.length,
        lessonsThisWeek: lessons.filter((l) => new Date(l.updatedAt).getTime() > weekAgo).length,
        inReview: courses.filter((c) => c.status === 'In review' || c.status === 'Submitted').length,
        changesRequested: courses.filter((c) => c.status === 'Changes requested').length,
      },
      continueCourse: continueCourse ? { id: continueCourse.id, title: continueCourse.title, classNo: continueCourse.classNo, completeness: continueCourse.completeness, updatedAt: continueCourse.updatedAt } : null,
      continueLesson,
      attention,
      coverage,
      engagement: {
        learners,
        completion: wavg('completion'),
        avgScore: wavg('avgScore'),
        courses: live.map((c) => ({ id: c.id, title: c.title, learners: c.stats!.learners, schools: c.stats!.schools, completion: c.stats!.completion })),
      },
    };
  }),
  route('get', '/analytics', ({ db, me, url }) => {
    const range = url.searchParams.get('range') ?? '30';
    const courseFilter = url.searchParams.get('course') ?? 'all';
    const days = range === 'year' ? Math.max(30, Math.ceil((Date.now() - new Date(new Date().getFullYear(), 0, 1).getTime()) / 864e5)) : Number(range) || 30;
    const live = db.courses.filter((c) => c.creatorId === me.id && c.liveVersion && c.stats);
    const selected = courseFilter === 'all' ? live : live.filter((c) => c.id === courseFilter);
    // Scale lifetime stats to the chosen window (mock): longer windows reach more learners.
    const factor = Math.min(1, 0.35 + days / 140);
    const rows = selected.map((c) => {
      const s = c.stats!;
      const r = seeded(`${c.id}-${range}`);
      return {
        id: c.id, title: c.title, classNo: c.classNo, version: c.liveVersion!, schools: s.schools,
        learners: Math.round(s.learners * factor), completion: Math.max(5, Math.min(100, s.completion + Math.round((r() - 0.5) * 6))),
        avgScore: Math.max(5, Math.min(100, s.avgScore + Math.round((r() - 0.5) * 6))), rating: s.rating,
        gamesPlayed: Math.round(s.gamesPlayed * factor), journey: s.journey,
      };
    });
    const learners = rows.reduce((n, r) => n + r.learners, 0);
    const w = (k: 'completion' | 'avgScore') => (learners ? Math.round(rows.reduce((n, r) => n + r[k] * r.learners, 0) / learners) : 0);
    const journeyKeys = ['theory', 'video', 'game', 'quiz'] as const;
    const journey = journeyKeys.map((k) => ({
      step: { theory: 'Theory', video: 'Video', game: 'Practice game', quiz: 'Quiz' }[k],
      completion: learners ? Math.round(rows.reduce((n, r) => n + r.journey[k] * r.learners, 0) / learners) : 0,
    }));
    const quizIds = new Set(selected.flatMap((c) => allLessons(c.chapters).map((l) => l.quizId).filter(Boolean) as string[]));
    const hardest = db.quizzes
      .filter((z) => quizIds.has(z.id))
      .flatMap((z) => z.questionIds.map((id) => ({ quiz: z, q: db.questions.find((q) => q.id === id) })))
      .filter((x) => x.q && x.q.correctRate !== undefined)
      .map((x) => ({ id: x.q!.id, text: x.q!.text, correctRate: x.q!.correctRate!, quizTitle: x.quiz.title, courseTitle: db.courses.find((c) => c.id === x.quiz.courseId)?.title ?? '' }))
      .sort((a, b) => a.correctRate - b.correctRate)
      .slice(0, 5);
    const trend = Array.from({ length: Math.min(days, 90) }, (_, i) => {
      const step = days > 90 ? Math.ceil(days / 90) : 1;
      const d = new Date();
      d.setDate(d.getDate() - (Math.min(days, 90) - 1 - i) * step);
      const r = seeded(`${courseFilter}-${d.toDateString()}`);
      const base = learners / Math.max(10, days / 1.5);
      return {
        date: d.toISOString().slice(0, 10),
        activeLearners: Math.round(base * (0.7 + r() * 0.6) * (d.getDay() === 0 ? 0.35 : 1)),
        gamesPlayed: Math.round((rows.reduce((n, x) => n + x.gamesPlayed, 0) / Math.max(10, days)) * (0.6 + r() * 0.8)),
      };
    });
    return {
      range, days, courseFilter,
      courses: live.map((c) => ({ id: c.id, title: c.title })),
      kpis: { learners, completion: w('completion'), avgScore: w('avgScore'), gamesPlayed: rows.reduce((n, r) => n + r.gamesPlayed, 0) },
      journey, hardest, rows, trend,
    };
  }),
  route('get', '/search', ({ db, me, url }) => {
    const term = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    if (term.length < 2) return [];
    const out: SearchResult[] = [];
    const courses = db.courses.filter((c) => c.creatorId === me.id);
    for (const c of courses) if (c.title.toLowerCase().includes(term)) out.push({ kind: 'course', id: c.id, title: c.title, subtitle: `Class ${c.classNo} · ${c.status}`, link: `/courses/${c.id}/build` });
    for (const c of courses) for (const l of allLessons(c.chapters)) if (l.title.toLowerCase().includes(term)) out.push({ kind: 'lesson', id: l.id, title: l.title, subtitle: `${c.title} · ${l.type}`, link: `/courses/${c.id}/build/${l.id}` });
    for (const q of db.questions.filter((x) => x.creatorId === me.id)) if (q.text.toLowerCase().includes(term) || q.id.toLowerCase() === term) out.push({ kind: 'question', id: q.id, title: q.text, subtitle: `${q.id} · Class ${q.classNo}`, link: `/question-bank?q=${encodeURIComponent(q.id)}` });
    for (const m of db.media.filter((x) => x.creatorId === me.id)) if (m.name.toLowerCase().includes(term)) out.push({ kind: 'media', id: m.id, title: m.name, subtitle: `${m.type.toUpperCase()} · ${m.status}`, link: `/media?open=${m.id}` });
    const byKind = (k: SearchResult['kind']) => out.filter((r) => r.kind === k).slice(0, 5);
    return [...byKind('course'), ...byKind('lesson'), ...byKind('question'), ...byKind('media')];
  }),

  // --------------------------------------------------------------- demo
  route(
    'post',
    '/demo/reset',
    () => {
      useDb.getState().reset();
      return { ok: true };
    },
    { auth: false },
  ),
];

function linkLesson(db: Db, me: Creator, body: Record<string, unknown>, set: (l: { gameId?: string; quizId?: string }) => void, item: { courseId?: string; lessonId?: string }) {
  const courseId = body.courseId as string | undefined;
  const lessonId = body.lessonId as string | undefined;
  if (!courseId || !lessonId) return;
  const c = db.courses.find((x) => x.id === courseId && x.creatorId === me.id);
  const l = c && allLessons(c.chapters).find((x) => x.id === lessonId);
  if (!c || !l) throw new HttpError(404, 'The lesson to attach to was not found.');
  if (!isEditable(c.status)) throw new HttpError(409, `${c.title} is ${c.status.toLowerCase()} and read-only. Saved without attaching.`);
  set(l);
  item.courseId = c.id;
  item.lessonId = l.id;
  c.updatedAt = nowIso();
}

function makeQuestion(db: Db, me: Creator, body: Record<string, unknown>): Question {
  const classNo = Number(body.classNo);
  assertAllocated(me, classNo);
  const q: Question = {
    id: nextId('Q', db.questions.map((x) => x.id)), creatorId: me.id, classNo, syllabusChapterId: String(body.syllabusChapterId ?? ''),
    type: (body.type as Question['type']) ?? 'mcq-single', text: String(body.text ?? ''),
    options: (body.options as Question['options']) ?? [], answer: String(body.answer ?? ''), pairs: (body.pairs as Question['pairs']) ?? [],
    order: (body.order as Question['order']) ?? [], marks: Number(body.marks ?? 1) || 1, explanation: String(body.explanation ?? ''),
    difficulty: (body.difficulty as Question['difficulty']) ?? 'Easy', bloom: (body.bloom as Question['bloom']) ?? 'Understand',
    status: (body.status as Question['status']) ?? 'Draft', createdAt: nowIso(), updatedAt: nowIso(),
  };
  const problem = questionProblem(q);
  if (problem) throw new HttpError(422, problem);
  return q;
}
