import { ArrowLeft, Check, ChevronLeft, ChevronRight, Laptop, Smartphone, Star, Tablet } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState } from '@/components/common/States';
import { LessonView } from '@/components/preview/LessonView';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Segmented } from '@/components/ui/tabs';
import { useQuery } from '@/hooks/useQuery';
import { allocationService } from '@/modules/allocation/service';
import { courseService } from '@/modules/courses/service';
import { gameService } from '@/modules/games/service';
import { mediaService } from '@/modules/media/service';
import { questionService } from '@/modules/question-bank/service';
import { quizService } from '@/modules/quizzes/service';
import type { Lesson, LessonType } from '@/types';
import { LESSON_TYPE_LABEL, type ContentLookup } from '@/utils/course';
import { cn } from '@/utils/cn';

type Device = 'laptop' | 'tablet' | 'phone';
const WIDTH: Record<Device, string> = { laptop: 'max-w-[1100px]', tablet: 'max-w-[768px]', phone: 'max-w-[390px]' };

export default function StudentPreviewPage() {
  const { courseId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const device = (params.get('device') as Device) || 'laptop';
  const courseQ = useQuery(() => courseService.get(courseId), [courseId]);
  const gamesQ = useQuery(() => gameService.list(), []);
  const quizzesQ = useQuery(() => quizService.list(), []);
  const questionsQ = useQuery(() => questionService.list(), []);
  const mediaQ = useQuery(() => mediaService.list(), []);
  const curQ = useQuery(() => allocationService.curriculum(), []);
  const course = courseQ.data;
  const ctx: ContentLookup = useMemo(
    () => ({ games: gamesQ.data ?? [], quizzes: quizzesQ.data ?? [], questions: questionsQ.data ?? [], media: mediaQ.data ?? [] }),
    [gamesQ.data, quizzesQ.data, questionsQ.data, mediaQ.data],
  );
  const flat = useMemo(() => (course?.chapters ?? []).flatMap((ch, ci) => ch.lessons.map((l, li) => ({ l, ci, li, chapter: ch }))), [course]);
  const lessonId = params.get('lesson') ?? flat[0]?.l.id;
  const idx = Math.max(0, flat.findIndex((x) => x.l.id === lessonId));
  const cur = flat[idx];
  const xp = curQ.data?.xpRules ?? { theory: 5, video: 10, game: 15, quiz: 20, badge: { name: '', afterGames: 3 } };
  const xpOf = (t: LessonType) => (t === 'resource' ? 0 : xp[t]);

  useEffect(() => {
    document.title = `Student preview · ${course?.title ?? 'Course'} · ALS`;
  }, [course?.title]);

  const set = (k: string, v: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      n.set(k, v);
      return n;
    }, { replace: true });

  if (courseQ.error && !course) return <ErrorState message={courseQ.error.message} onRetry={courseQ.refetch} />;
  if (!course) return <div className="p-6"><Skeleton className="h-[70vh] rounded-card" /></div>;

  const chapterLessons = cur ? cur.chapter.lessons : [];
  const earned = cur ? chapterLessons.slice(0, cur.li).reduce((n, l) => n + xpOf(l.type), 0) : 0;
  const primary = course.classNo <= 8;

  return (
    <div className="flex min-h-screen flex-col bg-[#E6ECF5]">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-3 md:px-8">
        <Link to={`/courses/${course.id}/build${cur ? `/${cur.l.id}` : ''}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <ArrowLeft className="size-4" /> Back to builder
        </Link>
        <h1 className="font-sans text-[15px] font-semibold">Student preview</h1>
        <span className="rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">Preview only · no XP recorded</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented<Device>
            ariaLabel="Device"
            value={device}
            onChange={(v) => set('device', v)}
            items={[
              { value: 'laptop', label: 'Laptop', icon: <Laptop /> },
              { value: 'tablet', label: 'Tablet', icon: <Tablet /> },
              { value: 'phone', label: 'Phone', icon: <Smartphone /> },
            ]}
          />
          <Select
            aria-label="Lesson"
            className="w-56"
            value={cur?.l.id ?? ''}
            onChange={(e) => set('lesson', e.target.value)}
            options={flat.map((x) => ({ value: x.l.id, label: `Lesson ${x.ci + 1}.${x.li + 1} · ${LESSON_TYPE_LABEL[x.l.type]}: ${x.l.title}` }))}
          />
        </div>
      </header>
      <main className="flex flex-1 justify-center px-3 py-6 md:py-12">
        <div className={cn('w-full overflow-hidden rounded-[18px] bg-surface shadow-pop transition-[max-width] duration-250', WIDTH[device], device === 'phone' && 'rounded-[28px] border-[10px] border-ink')} aria-label={`${device} preview frame`}>
          <div className={cn('flex flex-wrap items-center gap-3 px-6 py-4 text-white', primary ? 'bg-gradient-to-r from-primary to-[#3B7BF0]' : 'bg-navy')}>
            <p className="font-heading text-lg font-bold">{course.title}</p>
            {cur && (
              <p className="text-sm text-white/85">
                Chapter {cur.ci + 1} · {cur.chapter.title}
              </p>
            )}
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">
              <Star className="size-4 fill-accent text-accent" aria-hidden /> {earned} XP
            </span>
          </div>
          {cur ? (
            <>
              <ol className="flex flex-wrap items-center gap-2 border-b border-line bg-[#F6F8FC] px-6 py-3" aria-label="Lessons in this chapter">
                {chapterLessons.map((l, i) => {
                  const state = i < cur.li ? 'done' : i === cur.li ? 'current' : 'upcoming';
                  return (
                    <li key={l.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => set('lesson', l.id)}
                        aria-current={state === 'current' ? 'step' : undefined}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          state === 'done' && 'bg-success-soft text-success',
                          state === 'current' && 'bg-primary text-white',
                          state === 'upcoming' && 'border border-line bg-white text-muted',
                        )}
                      >
                        {state === 'done' && <Check className="size-3.5" aria-hidden />}
                        {LESSON_TYPE_LABEL[l.type]}
                        <span className="sr-only">
                          : {l.title}, {state}
                        </span>
                      </button>
                      {i < chapterLessons.length - 1 && <span className="text-muted" aria-hidden>→</span>}
                    </li>
                  );
                })}
              </ol>
              <div className={cn('px-6 py-6', primary && 'bg-gradient-to-b from-[#FFF8EC] to-[#FFF1DC]')}>
                <h2 className="font-heading text-2xl font-bold">{cur.l.title}</h2>
                <p className="mb-4 mt-1 text-sm text-muted">{hint(cur.l)}</p>
                <LessonView key={cur.l.id} lesson={cur.l} ctx={ctx} xp={xp} classNo={course.classNo} />
                <div className="mt-6 flex justify-between">
                  <button type="button" disabled={idx === 0} onClick={() => set('lesson', flat[idx - 1]!.l.id)} className="inline-flex items-center gap-1 rounded-ctl border border-line bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40">
                    <ChevronLeft className="size-4" /> Previous
                  </button>
                  <button type="button" disabled={idx >= flat.length - 1} onClick={() => set('lesson', flat[idx + 1]!.l.id)} className="inline-flex items-center gap-1 rounded-ctl bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
                    Next <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="p-8 text-center text-muted">This course has no lessons yet.</p>
          )}
        </div>
      </main>
    </div>
  );
}

function hint(l: Lesson) {
  return {
    theory: 'Read carefully, then move on to the video.',
    video: l.video?.captionsFile ? 'Watch the video. Captions are available.' : 'Watch the video.',
    resource: 'Open the files your teacher shared.',
    game: 'Tap a picture, then tap the fraction it shows.',
    quiz: 'Answer each question, then check your answers.',
  }[l.type];
}
