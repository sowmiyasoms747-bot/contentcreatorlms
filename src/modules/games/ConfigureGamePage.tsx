import { AlertCircle, Eye, Plus, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { SortableList } from '@/components/common/SortableList';
import { EmptyState, ErrorState } from '@/components/common/States';
import { ChipToggleGroup } from '@/components/forms/ChipToggleGroup';
import { FormField } from '@/components/forms/FormField';
import { GamePreview } from '@/components/preview/GamePreview';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/controls';
import { Drawer, Modal } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { allocationService } from '@/modules/allocation/service';
import { courseService } from '@/modules/courses/service';
import { questionService } from '@/modules/question-bank/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { GameConfig, GamePair, GameSettings, TemplateId } from '@/types';
import { isEditable, templateName } from '@/utils/course';
import { uid } from '@/utils/ids';
import { cn } from '@/utils/cn';
import { templateAvailability } from './GamesPage';
import { gameService } from './service';
import { DEFAULT_SETTINGS, PAIR_LIMITS, starterConfig, validateGame } from './templates';

interface FormState {
  title: string;
  classNo: number;
  config: GameConfig;
  settings: GameSettings;
  link: string; // "courseId|lessonId" or ''
}

export default function ConfigureGamePage() {
  const { activityId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const me = useCreator();
  const isNew = !activityId;
  const templateParam = params.get('template') as TemplateId | null;
  const fromCourse = params.get('course');
  const fromLesson = params.get('lesson');
  const existing = useQuery(() => gameService.get(activityId!), [activityId], !isNew);
  const templates = useQuery(() => allocationService.templates(), []);
  const courses = useQuery(() => courseService.list(), []);
  const curQ = useQuery(() => allocationService.curriculum(), []);
  const templateId: TemplateId | undefined = isNew ? (templateParam ?? undefined) : existing.data?.templateId;
  const template = templates.data?.find((t) => t.id === templateId);
  const [form, setForm] = useState<FormState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [playOpen, setPlayOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const skipGuard = useRef(false);
  const canGames = me.permissions.configureGames;

  // Initialise the form once data is ready.
  useEffect(() => {
    if (form) return;
    if (isNew && templateId && courses.data) {
      const c = courses.data.find((x) => x.id === fromCourse);
      const firstOk = me.classes.find((n) => !template || (n >= template.classMin && n <= template.classMax)) ?? me.classes[0]!;
      setForm({
        title: c?.chapters.flatMap((ch) => ch.lessons).find((l) => l.id === fromLesson)?.title ?? `${templateName(templateId)} activity`,
        classNo: c?.classNo ?? firstOk,
        config: starterConfig(templateId),
        settings: { ...DEFAULT_SETTINGS },
        link: c && fromLesson ? `${c.id}|${fromLesson}` : '',
      });
    }
    if (!isNew && existing.data) {
      const g = existing.data;
      setForm({
        title: g.title,
        classNo: g.classNo,
        config: g.config,
        settings: g.settings,
        link: fromCourse && fromLesson ? `${fromCourse}|${fromLesson}` : g.courseId && g.lessonId ? `${g.courseId}|${g.lessonId}` : '',
      });
    }
  }, [form, isNew, templateId, template, courses.data, existing.data, fromCourse, fromLesson, me.classes]);

  const title = form?.title || (isNew ? 'New activity' : existing.data?.title) || 'Activity';
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Game Activities', to: '/games' }, { label: title }]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !skipGuard.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const lessonOptions = useMemo(() => {
    if (!form) return [];
    return (courses.data ?? [])
      .filter((c) => c.classNo === form.classNo)
      .flatMap((c) =>
        c.chapters.flatMap((ch, ci) =>
          ch.lessons
            .filter((l) => l.type === 'game')
            .map((l) => ({
              value: `${c.id}|${l.id}`,
              label: `${c.title} → Ch ${ci + 1} · ${l.title}${l.gameId && l.gameId !== activityId ? ' (has an activity)' : ''}`,
              disabled: !isEditable(c.status),
            })),
        ),
      );
  }, [courses.data, form, activityId]);

  if ((isNew && !templateParam) || (isNew && templates.data && !template)) {
    return <EmptyState title="Choose a template first" description="Open Game Activities and pick a template." action={<Button onClick={() => navigate('/games')}>Browse templates</Button>} />;
  }
  if (existing.error && !existing.data) return <ErrorState message={existing.error.message} onRetry={existing.refetch} />;
  if (!form || !templateId || !templates.data) return <Skeleton className="h-[70vh] rounded-card" />;

  const xp = curQ.data?.xpRules ?? { theory: 5, video: 10, game: 15, quiz: 20, badge: { name: 'Fraction Finder', afterGames: 3 } };
  const locked = template ? templateAvailability(template, [form.classNo]) : null;
  const errors = validateGame(form.title, templateId, form.config);
  const set = (p: Partial<FormState>) => {
    setForm((f) => (f ? { ...f, ...p } : f));
    setDirty(true);
  };
  const setConfig = (p: Partial<GameConfig>) => set({ config: { ...form.config, ...p } });
  const [linkCourseId, linkLessonId] = form.link ? form.link.split('|') : [undefined, undefined];
  const linkCourse = courses.data?.find((c) => c.id === linkCourseId);
  const readOnlyReason = !canGames ? permissionReason('configureGames') : locked ? `${templateName(templateId)} is ${locked.toLowerCase()} for Class ${form.classNo}.` : null;

  const save = async (status: 'Draft' | 'Ready') => {
    if (status === 'Ready' && errors.length) {
      setShowErrors(true);
      toast.error('Fix the highlighted problems, or save as draft.');
      return;
    }
    setSaving(true);
    try {
      const body = { templateId, title: form.title.trim() || 'Untitled activity', classNo: form.classNo, config: form.config, settings: form.settings, status, courseId: linkCourseId, lessonId: linkLessonId };
      const g = isNew ? await gameService.create(body) : await gameService.update(activityId!, body);
      setDirty(false);
      skipGuard.current = true;
      toast.success(linkCourse ? `${status === 'Ready' ? 'Saved' : 'Draft saved'} and attached to ${linkCourse.title}` : status === 'Ready' ? 'Activity saved' : 'Draft saved');
      if (fromCourse && fromLesson) navigate(`/courses/${fromCourse}/build/${fromLesson}`);
      else if (isNew) navigate(`/games/${g.id}`, { replace: true });
      skipGuard.current = false;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const pairLimits = PAIR_LIMITS[templateId];

  return (
    <>
      <PageHeader
        title={form.title || 'Untitled activity'}
        chip={<StatusChip status={isNew ? 'Draft' : (existing.data?.status ?? 'Draft')} />}
        subtitle={`${templateName(templateId)} template · ${linkCourse ? `${linkCourse.title} → ${linkCourse.chapters.find((ch) => ch.lessons.some((l) => l.id === linkLessonId))?.title ?? 'lesson'}` : 'Not attached to a lesson'} · Class ${form.classNo}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPlayOpen(true)}>
              <Eye /> Play preview
            </Button>
            <Button variant="secondary" loading={saving} disabledReason={readOnlyReason} onClick={() => save('Draft')}>
              Save draft
            </Button>
            <Button loading={saving} disabledReason={readOnlyReason} onClick={() => save('Ready')}>
              Save activity
            </Button>
          </>
        }
      />
      <PermissionBanner permission="configureGames" />
      {fromCourse && fromLesson && (
        <p className="mb-4 text-sm">
          <Link to={`/courses/${fromCourse}/build/${fromLesson}`} className="font-semibold text-primary hover:underline">
            ← Back to the lesson in the builder
          </Link>
        </p>
      )}
      {showErrors && errors.length > 0 && (
        <div role="alert" className="mb-4 rounded-card bg-error-soft px-4 py-3 text-sm text-error">
          <p className="flex items-center gap-2 font-semibold">
            <AlertCircle className="size-4" /> Before saving as ready:
          </p>
          <ul className="ml-6 mt-1 list-disc">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card className="space-y-6 p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
            <FormField label="Activity title" required error={showErrors && !form.title.trim() ? 'Give the activity a title.' : undefined}>
              <Input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} />
            </FormField>
            <FormField label="Class">
              <Select
                value={String(form.classNo)}
                disabled={!!linkCourse || !isNew}
                onChange={(e) => set({ classNo: Number(e.target.value), link: '' })}
                options={me.classes.map((n) => ({ value: String(n), label: `Class ${n}`, disabled: !!(template && templateAvailability(template, [n])) }))}
              />
            </FormField>
          </div>

          {(templateId === 'match-pairs' || templateId === 'memory-cards') && pairLimits && (
            <section aria-labelledby="pairs-h">
              <h2 id="pairs-h" className="mb-3 font-heading text-[17px] font-semibold">
                Pairs ({form.config.pairs.length} of {pairLimits[0]}–{pairLimits[1]})
              </h2>
              <div className="overflow-hidden rounded-card border border-line">
                <div className="hidden grid-cols-[32px_1fr_1fr_40px] gap-3 border-b border-line bg-[#F8FAFD] px-3 py-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted sm:grid">
                  <span />
                  <span>Card A</span>
                  <span>Card B</span>
                  <span />
                </div>
                <SortableList
                  items={form.config.pairs}
                  label={(p) => `pair ${p.a.text} and ${p.b.text}`}
                  onReorder={(pairs) => setConfig({ pairs })}
                  renderItem={(p, handle, i) => <PairRow key={p.id} pair={p} index={i} handle={handle} onChange={(np) => setConfig({ pairs: form.config.pairs.map((x) => (x.id === p.id ? np : x)) })} onRemove={() => setConfig({ pairs: form.config.pairs.filter((x) => x.id !== p.id) })} canRemove={form.config.pairs.length > pairLimits[0]} />}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabledReason={form.config.pairs.length >= pairLimits[1] ? `Maximum ${pairLimits[1]} pairs.` : null}
                  onClick={() => setConfig({ pairs: [...form.config.pairs, { id: uid('p'), a: { kind: 'text', text: '' }, b: { kind: 'text', text: '' } }] })}
                >
                  <Plus /> Add pair
                </Button>
                <Button variant="link" size="sm" onClick={() => setImportOpen(true)}>
                  Import from question bank
                </Button>
              </div>
            </section>
          )}

          {templateId === 'drag-drop' && <DragDropForm config={form.config} setConfig={setConfig} />}
          {templateId === 'math-challenge' && <MathForm config={form.config} setConfig={setConfig} />}
          {templateId === 'word-puzzle' && <WordForm config={form.config} setConfig={setConfig} />}
          {templateId === 'quiz-challenge' && <p className="rounded-ctl bg-neutral-soft p-3 text-sm text-neutral">Quiz Challenge pulls questions from your bank. It is not enabled for your classes.</p>}

          <section aria-labelledby="settings-h">
            <h2 id="settings-h" className="mb-3 font-heading text-[17px] font-semibold">
              Settings
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Difficulty">
                <Select value={form.settings.difficulty} onChange={(e) => set({ settings: { ...form.settings, difficulty: e.target.value as GameSettings['difficulty'] } })} options={['Easy', 'Medium', 'Hard'].map((v) => ({ value: v, label: v }))} />
              </FormField>
              <FormField label="Time limit">
                <Select value={form.settings.timeLimit} onChange={(e) => set({ settings: { ...form.settings, timeLimit: e.target.value as GameSettings['timeLimit'] } })} options={['No limit', '1 min', '2 min', '5 min'].map((v) => ({ value: v, label: v }))} />
              </FormField>
              <FormField label="Attempts">
                <Select value={form.settings.attempts} onChange={(e) => set({ settings: { ...form.settings, attempts: e.target.value as GameSettings['attempts'] } })} options={['Unlimited', '1', '2', '3'].map((v) => ({ value: v, label: v }))} />
              </FormField>
            </div>
            <div className="mt-4 flex flex-wrap gap-6">
              <Switch label="Shuffle cards each attempt" checked={form.settings.shuffle} onCheckedChange={(v) => set({ settings: { ...form.settings, shuffle: v } })} />
              <Switch label="Read text aloud (audio)" checked={form.settings.readAloud} onCheckedChange={(v) => set({ settings: { ...form.settings, readAloud: v } })} />
            </div>
          </section>

          <FormField label="Attach to lesson" hint="Only practice-game lessons in editable courses for this class are listed.">
            <Select value={form.link} onChange={(e) => set({ link: e.target.value })} options={[{ value: '', label: 'Not attached (keep in library)' }, ...lessonOptions]} />
          </FormField>

          <p className="flex items-start gap-2 rounded-ctl bg-bg px-3 py-3 text-sm">
            <Star className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            <span>
              XP is set by Super Admin: <strong>{xp.game} XP</strong> per completed game, badge <strong>{xp.badge.name}</strong> at {xp.badge.afterGames} games. You cannot change XP here.
            </span>
          </p>
        </Card>
        <Card className="p-5 lg:sticky lg:top-20">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-[17px] font-semibold">Live preview</h2>
            <span className="text-[13px] text-muted">Class {form.classNo} view</span>
          </div>
          <GamePreview game={{ templateId, title: form.title, config: form.config, settings: form.settings }} xp={xp.game} />
        </Card>
      </div>

      <Modal open={playOpen} onOpenChange={setPlayOpen} title="Play preview" description="Preview only. No XP is recorded." size="lg">
        <GamePreview game={{ templateId, title: form.title, config: form.config, settings: form.settings }} xp={xp.game} />
      </Modal>
      <ImportPairsDrawer
        open={importOpen}
        onOpenChange={setImportOpen}
        classNo={form.classNo}
        max={(pairLimits?.[1] ?? 10) - form.config.pairs.length}
        onImport={(pairs) => {
          setConfig({ pairs: [...form.config.pairs, ...pairs] });
          toast.success(`Imported ${pairs.length} pair(s)`);
        }}
      />
      <Modal
        open={blocker.state === 'blocked'}
        onOpenChange={(o) => !o && blocker.reset?.()}
        title="Leave without saving?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>
              Stay
            </Button>
            <Button variant="destructive" onClick={() => blocker.proceed?.()}>
              Leave without saving
            </Button>
          </>
        }
      >
        <p className="text-sm">You have unsaved changes to {form.title || 'this activity'}.</p>
      </Modal>
    </>
  );
}

function PairRow({ pair, index, handle, onChange, onRemove, canRemove }: { pair: GamePair; index: number; handle: React.ReactNode; onChange: (p: GamePair) => void; onRemove: () => void; canRemove: boolean }) {
  return (
    <div className="grid grid-cols-[32px_1fr_40px] items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 last:border-0 sm:grid-cols-[32px_1fr_1fr_40px]">
      {handle}
      <div className="flex gap-2">
        <select
          aria-label={`Pair ${index + 1} card A type`}
          value={pair.a.kind}
          onChange={(e) => onChange({ ...pair, a: { ...pair.a, kind: e.target.value as 'text' | 'image' } })}
          className="h-10 rounded-ctl border border-line bg-surface px-2 text-sm"
        >
          <option value="text">Text</option>
          <option value="image">Image</option>
        </select>
        <Input aria-label={`Pair ${index + 1} card A ${pair.a.kind === 'image' ? 'image description' : 'text'}`} placeholder={pair.a.kind === 'image' ? 'e.g. pizza, 1 of 4 shaded' : 'e.g. one third'} value={pair.a.text} onChange={(e) => onChange({ ...pair, a: { ...pair.a, text: e.target.value } })} />
      </div>
      <Input aria-label={`Pair ${index + 1} card B`} placeholder="e.g. ¼" value={pair.b.text} onChange={(e) => onChange({ ...pair, b: { ...pair.b, text: e.target.value } })} className="col-start-2 sm:col-start-auto" />
      <Button size="icon-sm" variant="subtle" aria-label={`Remove pair ${index + 1}`} disabledReason={canRemove ? null : 'Keep the minimum number of pairs.'} onClick={onRemove} className="row-start-1 col-start-3 sm:row-auto sm:col-auto">
        <X />
      </Button>
    </div>
  );
}

function DragDropForm({ config, setConfig }: { config: GameConfig; setConfig: (p: Partial<GameConfig>) => void }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="mb-2 font-heading text-[17px] font-semibold">Groups ({config.targets.length})</h2>
        <ul className="space-y-2">
          {config.targets.map((t, i) => (
            <li key={t.id} className="flex gap-2">
              <Input aria-label={`Group ${i + 1} name`} value={t.label} onChange={(e) => setConfig({ targets: config.targets.map((x) => (x.id === t.id ? { ...x, label: e.target.value } : x)) })} />
              <Button size="icon" variant="subtle" aria-label={`Remove group ${i + 1}`} disabledReason={config.targets.length <= 2 ? 'Keep at least two groups.' : null} onClick={() => setConfig({ targets: config.targets.filter((x) => x.id !== t.id), items: config.items.map((it) => (it.targetId === t.id ? { ...it, targetId: '' } : it)) })}>
                <X />
              </Button>
            </li>
          ))}
        </ul>
        <Button size="sm" variant="secondary" className="mt-2" disabledReason={config.targets.length >= 4 ? 'Maximum 4 groups.' : null} onClick={() => setConfig({ targets: [...config.targets, { id: uid('t'), label: '' }] })}>
          <Plus /> Add group
        </Button>
      </div>
      <div>
        <h2 className="mb-2 font-heading text-[17px] font-semibold">Items ({config.items.length})</h2>
        <SortableList
          items={config.items}
          label={(x) => `item ${x.text}`}
          onReorder={(items) => setConfig({ items })}
          className="space-y-2"
          renderItem={(it, handle, i) => (
            <div className="flex items-center gap-2">
              {handle}
              <Input aria-label={`Item ${i + 1} text`} value={it.text} onChange={(e) => setConfig({ items: config.items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)) })} />
              <Select aria-label={`Item ${i + 1} group`} className="w-48" value={it.targetId} onChange={(e) => setConfig({ items: config.items.map((x) => (x.id === it.id ? { ...x, targetId: e.target.value } : x)) })} options={[{ value: '', label: 'Choose group' }, ...config.targets.map((t) => ({ value: t.id, label: t.label || 'Unnamed group' }))]} />
              <Button size="icon" variant="subtle" aria-label={`Remove item ${i + 1}`} onClick={() => setConfig({ items: config.items.filter((x) => x.id !== it.id) })}>
                <X />
              </Button>
            </div>
          )}
        />
        <Button size="sm" variant="secondary" className="mt-2" disabledReason={config.items.length >= 12 ? 'Maximum 12 items.' : null} onClick={() => setConfig({ items: [...config.items, { id: uid('i'), text: '', targetId: config.targets[0]?.id ?? '' }] })}>
          <Plus /> Add item
        </Button>
      </div>
    </section>
  );
}

function MathForm({ config, setConfig }: { config: GameConfig; setConfig: (p: Partial<GameConfig>) => void }) {
  const r = config.range;
  return (
    <section className="space-y-4">
      <h2 className="font-heading text-[17px] font-semibold">Question generator</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Smallest number">
          <Input type="number" value={r.min} onChange={(e) => setConfig({ range: { ...r, min: Number(e.target.value) } })} />
        </FormField>
        <FormField label="Largest number">
          <Input type="number" value={r.max} onChange={(e) => setConfig({ range: { ...r, max: Number(e.target.value) } })} />
        </FormField>
        <FormField label="Questions (5–20)">
          <Input type="number" min={5} max={20} value={r.count} onChange={(e) => setConfig({ range: { ...r, count: Number(e.target.value) } })} />
        </FormField>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Operations</p>
        <ChipToggleGroup ariaLabel="Operations" multiple value={r.ops} onChange={(ops) => setConfig({ range: { ...r, ops: ops as GameConfig['range']['ops'] } })} options={(['+', '-', '×', '÷'] as const).map((o) => ({ value: o, label: o }))} />
      </div>
    </section>
  );
}

function WordForm({ config, setConfig }: { config: GameConfig; setConfig: (p: Partial<GameConfig>) => void }) {
  return (
    <section>
      <h2 className="mb-2 font-heading text-[17px] font-semibold">Words and clues ({config.words.length})</h2>
      <ul className="space-y-2">
        {config.words.map((w, i) => (
          <li key={w.id} className="grid grid-cols-[1fr_2fr_40px] gap-2">
            <Input aria-label={`Word ${i + 1}`} value={w.word} onChange={(e) => setConfig({ words: config.words.map((x) => (x.id === w.id ? { ...x, word: e.target.value } : x)) })} placeholder="HALF" />
            <Input aria-label={`Clue ${i + 1}`} value={w.clue} onChange={(e) => setConfig({ words: config.words.map((x) => (x.id === w.id ? { ...x, clue: e.target.value } : x)) })} placeholder="One of two equal parts" />
            <Button size="icon" variant="subtle" aria-label={`Remove word ${i + 1}`} onClick={() => setConfig({ words: config.words.filter((x) => x.id !== w.id) })}>
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="secondary" className="mt-2" disabledReason={config.words.length >= 10 ? 'Maximum 10 words.' : null} onClick={() => setConfig({ words: [...config.words, { id: uid('w'), word: '', clue: '' }] })}>
        <Plus /> Add word
      </Button>
    </section>
  );
}

function ImportPairsDrawer({ open, onOpenChange, classNo, max, onImport }: { open: boolean; onOpenChange: (o: boolean) => void; classNo: number; max: number; onImport: (p: GamePair[]) => void }) {
  const q = useQuery(() => questionService.list(), [], open);
  const [sel, setSel] = useState<string[]>([]);
  const candidates = useMemo(
    () =>
      (q.data ?? [])
        .filter((x) => x.classNo === classNo)
        .flatMap((x) =>
          x.type === 'match'
            ? x.pairs.map((p) => ({ key: `${x.id}:${p.id}`, a: p.left, b: p.right, from: x.id }))
            : x.type === 'mcq-single' && x.options.some((o) => o.correct)
              ? [{ key: `${x.id}:q`, a: x.text, b: x.options.find((o) => o.correct)!.text, from: x.id }]
              : [],
        ),
    [q.data, classNo],
  );
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) setSel([]);
        onOpenChange(o);
      }}
      title="Import from question bank"
      description={`Class ${classNo} match questions and single-answer MCQs become pairs. You can add ${Math.max(0, max)} more.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={sel.length === 0}
            onClick={() => {
              onImport(candidates.filter((c) => sel.includes(c.key)).map((c) => ({ id: uid('p'), a: { kind: 'text', text: c.a }, b: { kind: 'text', text: c.b } })));
              setSel([]);
              onOpenChange(false);
            }}
          >
            Import {sel.length || ''} pair{sel.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      {q.loading && !q.data ? (
        <Skeleton className="h-60" />
      ) : candidates.length === 0 ? (
        <EmptyState title="Nothing to import" description={`No Class ${classNo} match or MCQ questions in your bank yet.`} />
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line">
          {candidates.map((c) => {
            const on = sel.includes(c.key);
            const full = !on && sel.length >= max;
            return (
              <li key={c.key} className={cn('flex items-start gap-3 px-3 py-2.5', full && 'opacity-50')}>
                <Checkbox aria-label={`Import ${c.a} with ${c.b}`} checked={on} disabled={full} onCheckedChange={(v) => setSel(v ? [...sel, c.key] : sel.filter((x) => x !== c.key))} />
                <span className="min-w-0 text-sm">
                  <span className="block">{c.a}</span>
                  <span className="block font-semibold text-primary">↔ {c.b}</span>
                  <span className="text-xs text-muted">{c.from}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
