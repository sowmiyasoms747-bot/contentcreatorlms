import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import type { CourseChapter } from '@/types';
import type { CourseSummary } from '@/types/api';

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

const isTemp = (id: string) => id.startsWith('tmp-');

/** After a save, copy server-assigned ids onto rows that were still temporary locally. */
function adoptIds(local: CourseChapter[], server: CourseChapter[]): CourseChapter[] {
  return local.map((ch, i) => {
    const s = server[i];
    if (!s) return ch;
    return {
      ...ch,
      id: isTemp(ch.id) ? s.id : ch.id,
      lessons: ch.lessons.map((l, j) => (isTemp(l.id) && s.lessons[j] ? { ...l, id: s.lessons[j]!.id } : l)),
    };
  });
}

/**
 * Local working copy of a course outline with debounced autosave to the (mock) API.
 * Structural edits save immediately and resolve with server ids.
 */
export function useCourseDraft(course: CourseSummary | undefined, autosaveMs: number, lastLessonId?: string) {
  const [chapters, setChapters] = useState<CourseChapter[] | null>(null);
  const [state, setStateRaw] = useState<SaveState>('idle');
  // Mirror of `state` that is current immediately, for guards that run before React re-renders
  // (e.g. navigating right after an awaited save).
  const stateRef = useRef<SaveState>('idle');
  const setState = useCallback((s: SaveState) => {
    stateRef.current = s;
    setStateRaw(s);
  }, []);
  const isPending = useCallback(() => stateRef.current === 'dirty' || stateRef.current === 'saving', []);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const latest = useRef<CourseChapter[] | null>(null);
  const editSeq = useRef(0);
  const syncedAt = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const courseId = course?.id;
  const lastLessonRef = useRef(lastLessonId);
  lastLessonRef.current = lastLessonId;
  const pending = state === 'dirty' || state === 'saving';

  // Adopt server state when not editing (first load, withdraw, restore, new version...)
  useEffect(() => {
    if (!course) return;
    if (pending) return;
    if (syncedAt.current !== `${course.id}:${course.updatedAt}:${course.version}:${course.status}`) {
      syncedAt.current = `${course.id}:${course.updatedAt}:${course.version}:${course.status}`;
      latest.current = course.chapters;
      setChapters(course.chapters);
      if (!savedAt) setSavedAt(course.updatedAt);
    }
  }, [course, pending, savedAt]);

  const save = useCallback(async (): Promise<CourseChapter[] | null> => {
    clearTimeout(timer.current);
    if (!courseId || !latest.current) return latest.current;
    const seq = editSeq.current;
    const payload = latest.current;
    const run = queue.current.then(async () => {
      setState('saving');
      try {
        const res = await courseService.update(courseId, { chapters: payload, lastEditedLessonId: lastLessonRef.current });
        syncedAt.current = `${res.id}:${res.updatedAt}:${res.version}:${res.status}`;
        const next = editSeq.current === seq ? res.chapters : adoptIds(latest.current ?? res.chapters, res.chapters);
        latest.current = next;
        setChapters(next);
        setSavedAt(res.updatedAt);
        setState(editSeq.current === seq ? 'saved' : 'dirty');
        return next;
      } catch (e) {
        setState('error');
        toast.error(e instanceof ApiError ? e.message : 'Autosave failed. Your changes are kept here; retry with Save lesson.');
        throw e;
      }
    });
    queue.current = run.catch(() => undefined);
    return run as Promise<CourseChapter[]>;
  }, [courseId, setState]);

  const edit = useCallback(
    (updater: (prev: CourseChapter[]) => CourseChapter[], opts: { immediate?: boolean } = {}) => {
      if (!latest.current) return Promise.resolve(null);
      const next = updater(latest.current);
      latest.current = next;
      setChapters(next);
      editSeq.current += 1;
      setState('dirty');
      clearTimeout(timer.current);
      if (opts.immediate) return save();
      timer.current = setTimeout(() => {
        save().catch(() => undefined);
      }, autosaveMs);
      return Promise.resolve(next);
    },
    [save, autosaveMs, setState],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  // Browser-level guard while changes are not saved yet.
  useEffect(() => {
    if (!pending) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [pending]);

  return { chapters, edit, save, state, savedAt, pending, isPending };
}

export const tempId = (p: 'ch' | 'lsn') => `tmp-${p}-${Math.random().toString(36).slice(2, 9)}`;
