import { CheckCircle2, Download, FileText, Headphones, Pause, Play, Rocket, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Mascot } from '@/components/common/brand';
import type { Lesson, Question, XpRules } from '@/types';
import { htmlText, type ContentLookup } from '@/utils/course';
import { cn } from '@/utils/cn';
import { GamePreview } from './GamePreview';

/** Renders one lesson the way a learner sees it. Primary classes get warm colours and the mascot; 9–12 is calmer. */
export function LessonView({ lesson, ctx, xp, classNo }: { lesson: Lesson; ctx: ContentLookup; xp: XpRules; classNo: number }) {
  const primary = classNo <= 8;
  switch (lesson.type) {
    case 'theory':
      return (
        <div className={cn('rounded-card p-5', primary ? 'bg-[#FFFBF2]' : 'bg-surface')}>
          {htmlText(lesson.theoryHtml) ? (
            // Content is authored in this portal by the creator and sanitised by TipTap's schema.
            <div className="prose-als" dangerouslySetInnerHTML={{ __html: lesson.theoryHtml ?? '' }} />
          ) : (
            <p className="text-muted">This lesson has no content yet.</p>
          )}
          {primary && <MascotTip text={`Finish reading to earn ${xp.theory} XP!`} />}
        </div>
      );
    case 'video':
      return <VideoView lesson={lesson} ctx={ctx} xp={xp.video} primary={primary} />;
    case 'resource':
      return (
        <ul className="space-y-2">
          {(lesson.resources ?? []).map((r) => {
            const Icon = r.kind === 'audio' ? Headphones : r.kind === 'scorm' ? Rocket : r.studentCan === 'Download' ? Download : FileText;
            return (
              <li key={r.id} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3">
                <span className="flex size-10 items-center justify-center rounded-ctl bg-resource-soft text-resource">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.name}</span>
                  <span className="text-xs text-muted">{r.kind.toUpperCase()}</span>
                </span>
                <button type="button" className="rounded-ctl bg-primary px-3 py-2 text-sm font-semibold text-white" onClick={() => toast.info(`Preview only: “${r.studentCan}” for ${r.name} is simulated.`)}>
                  {r.studentCan === 'View and download' ? 'Open' : r.studentCan === 'Launch package' ? 'Launch' : r.studentCan}
                </button>
              </li>
            );
          })}
          {!(lesson.resources ?? []).length && <p className="text-muted">No files yet.</p>}
        </ul>
      );
    case 'game': {
      const g = ctx.games.find((x) => x.id === lesson.gameId);
      return g ? <GamePreview game={g} xp={xp.game} /> : <p className="text-muted">No activity attached yet.</p>;
    }
    case 'quiz': {
      const z = ctx.quizzes.find((x) => x.id === lesson.quizId);
      if (!z) return <p className="text-muted">No quiz attached yet.</p>;
      const qs = z.questionIds.map((id) => ctx.questions.find((q) => q.id === id)).filter(Boolean) as Question[];
      return <QuizPlayer key={z.id} questions={qs} passMark={z.passMark} xp={xp.quiz} primary={primary} />;
    }
  }
}

function MascotTip({ text }: { text: string }) {
  return (
    <div className="mt-4 flex items-end gap-2">
      <Mascot className="h-16 w-14" alt="Hedgehog mascot" />
      <p className="mb-2 rounded-card bg-white px-3 py-2 text-[13px] shadow-card">{text}</p>
    </div>
  );
}

function VideoView({ lesson, ctx, xp, primary }: { lesson: Lesson; ctx: ContentLookup; xp: number; primary: boolean }) {
  const v = lesson.video;
  const m = v?.mediaIds.map((id) => ctx.media.find((x) => x.id === id)).find((x) => x?.status === 'Ready');
  const dur = v?.duration ?? m?.duration ?? '0:00';
  const [mm, ss] = dur.split(':').map(Number);
  const total = (mm || 0) * 60 + (ss || 0) || 60;
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [cc, setCc] = useState(true);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => (p + 4 >= total ? (setPlaying(false), total) : p + 4)), 200);
    return () => clearInterval(t);
  }, [playing, total]);
  const pct = Math.round((pos / total) * 100);
  const done = pct >= (v?.completionPercent ?? 80);
  if (!v || (!m && !v.youtubeUrl)) return <p className="text-muted">No ready video yet.</p>;
  return (
    <div>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-card bg-[#0F1E40] text-white">
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} className="flex size-16 items-center justify-center rounded-full border-2 border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          {playing ? <Pause className="size-7" /> : <Play className="ml-1 size-7" />}
        </button>
        {cc && v.captionsFile && pos > 0 && <p className="absolute bottom-12 rounded bg-black/70 px-2 py-1 text-sm">[Captions from {v.captionsFile}]</p>}
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 text-xs">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
            <div className="h-full bg-white" style={{ width: `${pct}%` }} />
          </div>
          <span>{dur}</span>
          {v.captionsFile && (
            <button type="button" onClick={() => setCc((c) => !c)} aria-pressed={cc} className="rounded border border-white/50 px-1.5 font-bold">
              CC
            </button>
          )}
        </div>
      </div>
      <p className={cn('mt-2 text-sm', done ? 'font-semibold text-success' : 'text-muted')}>
        {done ? `Watched enough to complete: +${xp} XP (preview only)` : `Watch ${v.completionPercent}% to complete this lesson.`}
      </p>
      {primary && !done && <MascotTip text="Watch the video, then try the practice game!" />}
    </div>
  );
}

export function QuizPlayer({ questions, passMark, xp, primary }: { questions: Question[]; passMark: number; xp: number; primary: boolean }) {
  const [ans, setAns] = useState<Record<string, string | string[]>>({});
  const [checked, setChecked] = useState(false);
  const isRight = (q: Question): boolean => {
    const a = ans[q.id];
    switch (q.type) {
      case 'mcq-single':
      case 'true-false':
        return q.options.find((o) => o.correct)?.id === a;
      case 'mcq-multi': {
        const want = q.options.filter((o) => o.correct).map((o) => o.id).sort().join();
        return Array.isArray(a) && [...a].sort().join() === want;
      }
      case 'fill-blank':
      case 'short-answer':
        return typeof a === 'string' && a.trim().toLowerCase() === q.answer.trim().toLowerCase();
      case 'match':
        return q.pairs.every((p) => (ans[`${q.id}:${p.id}`] as string) === p.right);
      case 'ordering':
        return Array.isArray(a) && a.join('|') === q.order.map((o) => o.text).join('|');
    }
  };
  const total = questions.reduce((n, q) => n + q.marks, 0);
  const score = questions.reduce((n, q) => n + (isRight(q) ? q.marks : 0), 0);
  const pct = total ? Math.round((score / total) * 100) : 0;
  if (!questions.length) return <p className="text-muted">This quiz has no questions yet.</p>;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
      }}
    >
      {questions.map((q, i) => (
        <fieldset key={q.id} className={cn('rounded-card border bg-surface p-4', checked ? (isRight(q) ? 'border-success' : 'border-error') : 'border-line')}>
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="mb-3 font-semibold">
            {i + 1}. {q.text} <span className="text-xs font-normal text-muted">({q.marks} mark{q.marks > 1 ? 's' : ''})</span>
          </p>
          <QuestionInput q={q} ans={ans} setAns={setAns} disabled={checked} />
          {checked && (
            <p className={cn('mt-3 flex items-start gap-2 text-sm', isRight(q) ? 'text-success' : 'text-error')}>
              {isRight(q) ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
              {isRight(q) ? 'Correct!' : 'Not quite.'} {q.explanation}
            </p>
          )}
        </fieldset>
      ))}
      {checked ? (
        <div className={cn('rounded-card p-4', pct >= passMark ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
          <p className="font-semibold">
            Score {score} / {total} ({pct}%). {pct >= passMark ? `Passed! +${xp} XP (preview only, not recorded)` : `Pass mark is ${passMark}%.`}
          </p>
          <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => { setAns({}); setChecked(false); }}>
            Try again
          </button>
        </div>
      ) : (
        <button type="submit" className="h-11 rounded-ctl bg-primary px-5 font-semibold text-white hover:bg-primary-hover">
          Check answers
        </button>
      )}
      {primary && !checked && <MascotTip text="Take your time. You can try again!" />}
    </form>
  );
}

function QuestionInput({ q, ans, setAns, disabled }: { q: Question; ans: Record<string, string | string[]>; setAns: (f: (a: Record<string, string | string[]>) => Record<string, string | string[]>) => void; disabled: boolean }) {
  const rights = useMemo(() => [...q.pairs.map((p) => p.right)].sort(), [q.pairs]);
  const set = (k: string, v: string | string[]) => setAns((a) => ({ ...a, [k]: v }));
  switch (q.type) {
    case 'mcq-single':
    case 'true-false':
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => (
            <label key={o.id} className={cn('flex cursor-pointer items-center gap-2 rounded-ctl border px-3 py-2.5', ans[q.id] === o.id ? 'border-primary bg-primary-soft' : 'border-line')}>
              <input type="radio" name={q.id} checked={ans[q.id] === o.id} onChange={() => set(q.id, o.id)} disabled={disabled} className="accent-[#1650D8]" />
              {o.text}
            </label>
          ))}
        </div>
      );
    case 'mcq-multi': {
      const cur = (ans[q.id] as string[] | undefined) ?? [];
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => (
            <label key={o.id} className={cn('flex cursor-pointer items-center gap-2 rounded-ctl border px-3 py-2.5', cur.includes(o.id) ? 'border-primary bg-primary-soft' : 'border-line')}>
              <input type="checkbox" checked={cur.includes(o.id)} onChange={(e) => set(q.id, e.target.checked ? [...cur, o.id] : cur.filter((x) => x !== o.id))} disabled={disabled} className="accent-[#1650D8]" />
              {o.text}
            </label>
          ))}
        </div>
      );
    }
    case 'fill-blank':
    case 'short-answer':
      return <input aria-label="Your answer" value={(ans[q.id] as string) ?? ''} onChange={(e) => set(q.id, e.target.value)} disabled={disabled} className="h-10 w-full max-w-sm rounded-ctl border border-line px-3" />;
    case 'match':
      return (
        <div className="space-y-2">
          {q.pairs.map((p) => (
            <label key={p.id} className="flex items-center gap-3 text-sm">
              <span className="w-40 font-semibold">{p.left}</span>
              <select aria-label={`Match for ${p.left}`} value={(ans[`${q.id}:${p.id}`] as string) ?? ''} onChange={(e) => set(`${q.id}:${p.id}`, e.target.value)} disabled={disabled} className="h-9 rounded-ctl border border-line px-2">
                <option value="">Choose…</option>
                {rights.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    case 'ordering': {
      const cur = (ans[q.id] as string[] | undefined) ?? [...q.order.map((o) => o.text)].reverse();
      const move = (i: number, d: number) => {
        const n = [...cur];
        const j = i + d;
        if (j < 0 || j >= n.length) return;
        [n[i], n[j]] = [n[j]!, n[i]!];
        set(q.id, n);
      };
      return (
        <ol className="space-y-1.5">
          {cur.map((t, i) => (
            <li key={t} className="flex items-center gap-2 rounded-ctl border border-line px-3 py-2 text-sm">
              <span className="flex-1">{t}</span>
              <button type="button" aria-label={`Move ${t} up`} disabled={disabled || i === 0} onClick={() => move(i, -1)} className="rounded px-2 hover:bg-bg disabled:opacity-30">↑</button>
              <button type="button" aria-label={`Move ${t} down`} disabled={disabled || i === cur.length - 1} onClick={() => move(i, 1)} className="rounded px-2 hover:bg-bg disabled:opacity-30">↓</button>
            </li>
          ))}
        </ol>
      );
    }
  }
}
