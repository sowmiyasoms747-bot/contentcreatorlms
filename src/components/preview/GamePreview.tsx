import { HelpCircle, Image as ImageIcon, RotateCcw, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Mascot } from '@/components/common/brand';
import type { CardSide, GameConfig, GameSettings, TemplateId } from '@/types';
import { seeded } from '@/utils/random';
import { cn } from '@/utils/cn';

export interface PreviewGame {
  templateId: TemplateId;
  title: string;
  config: GameConfig;
  settings: GameSettings;
}

function shuffle<T>(arr: T[], seed: string, on: boolean): T[] {
  if (!on) return arr;
  const r = seeded(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Draws simple fraction pictures from descriptions like "pizza, 1 of 4 shaded". */
export function FractionPicture({ text, className }: { text: string; className?: string }) {
  const m = /(\d+)\s*of\s*(\d+)/i.exec(text);
  if (!m) {
    return (
      <span className={cn('flex flex-col items-center gap-1 text-[11px] leading-tight text-muted', className)}>
        <ImageIcon className="size-6 text-primary" aria-hidden />
        <span className="line-clamp-2">{text}</span>
      </span>
    );
  }
  const n = Math.min(Number(m[1]), Number(m[2]));
  const d = Math.max(1, Math.min(12, Number(m[2])));
  const bar = /bar|strip/i.test(text);
  if (bar) {
    return (
      <svg viewBox="0 0 64 24" className={cn('h-8 w-14', className)} role="img" aria-label={text}>
        {Array.from({ length: d }, (_, i) => (
          <rect key={i} x={2 + (i * 60) / d} y={2} width={60 / d} height={20} fill={i < n ? '#1650D8' : '#E9F0FF'} stroke="#1650D8" strokeWidth={1.5} />
        ))}
      </svg>
    );
  }
  const r = 26;
  const slices = Array.from({ length: d }, (_, i) => {
    const a0 = (i / d) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / d) * 2 * Math.PI - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = d === 1 ? `M 32 6 A ${r} ${r} 0 1 1 31.99 6 Z` : `M32,32 L${32 + r * Math.cos(a0)},${32 + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${32 + r * Math.cos(a1)},${32 + r * Math.sin(a1)} Z`;
    return <path key={i} d={p} fill={i < n ? '#1650D8' : '#E9F0FF'} stroke="#1650D8" strokeWidth={1.5} />;
  });
  return (
    <svg viewBox="0 0 64 64" className={cn('size-11', className)} role="img" aria-label={text}>
      {slices}
    </svg>
  );
}

function CardFace({ side }: { side: CardSide }) {
  return side.kind === 'image' ? <FractionPicture text={side.text} /> : <span className="px-1 text-center font-heading text-lg font-bold leading-tight text-ink">{side.text}</span>;
}

function Bubble({ text }: { text: string }) {
  return (
    <div className="mt-3 flex items-end gap-2">
      <Mascot className="h-16 w-14 shrink-0" alt="Hedgehog mascot" />
      <p className="mb-2 flex-1 rounded-card bg-white px-3 py-2 text-[13px] text-ink shadow-card" aria-live="polite">
        {text}
      </p>
    </div>
  );
}

export function GamePreview({ game, xp, compact, interactive = true }: { game: PreviewGame; xp: number; compact?: boolean; interactive?: boolean }) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <div className={cn('rounded-card bg-gradient-to-b from-[#FFF3DC] to-[#FFE6BF] p-4', compact && 'p-3')}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-heading text-[15px] font-bold text-ink">{game.title || 'Untitled activity'}</p>
        <div className="flex items-center gap-1.5">
          {interactive && (
            <button type="button" onClick={() => setResetKey((k) => k + 1)} aria-label="Restart preview" className="rounded-full bg-white p-1.5 text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <RotateCcw className="size-3.5" />
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-warning">
            <Star className="size-3.5 fill-accent text-accent" aria-hidden /> {xp} XP
          </span>
        </div>
      </div>
      <Body key={`${resetKey}-${JSON.stringify(game.config)}-${game.settings.shuffle}`} game={game} xp={xp} interactive={interactive} />
    </div>
  );
}

function Body({ game, xp, interactive }: { game: PreviewGame; xp: number; interactive: boolean }) {
  switch (game.templateId) {
    case 'match-pairs':
      return <MatchPairs game={game} xp={xp} interactive={interactive} />;
    case 'memory-cards':
      return <Memory game={game} xp={xp} interactive={interactive} />;
    case 'drag-drop':
      return <DragDrop game={game} xp={xp} interactive={interactive} />;
    case 'math-challenge':
      return <MathChallenge game={game} xp={xp} interactive={interactive} />;
    case 'word-puzzle':
      return <WordPuzzle game={game} xp={xp} interactive={interactive} />;
    default:
      return <Bubble text={`Quiz Challenge uses ${game.config.questionIds.length} questions from your bank.`} />;
  }
}

type GameProps = { game: PreviewGame; xp: number; interactive: boolean };

function MatchPairs({ game, xp, interactive }: GameProps) {
  const cards = useMemo(
    () =>
      shuffle(
        game.config.pairs.flatMap((p) => [
          { key: `${p.id}-a`, pair: p.id, side: p.a },
          { key: `${p.id}-b`, pair: p.id, side: p.b },
        ]),
        game.title,
        game.settings.shuffle,
      ),
    [game],
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [msg, setMsg] = useState('Find the picture that shows each fraction!');
  const done = matched.length > 0 && matched.length === game.config.pairs.length;
  const tap = (key: string, pair: string) => {
    if (!interactive || matched.includes(pair) || picked.includes(key)) return;
    const next = [...picked, key];
    if (next.length < 2) return setPicked(next);
    const [a, b] = next.map((k) => cards.find((c) => c.key === k)!);
    if (a!.pair === b!.pair) {
      const m = [...matched, a!.pair];
      setMatched(m);
      setMsg(m.length === game.config.pairs.length ? `All matched! +${xp} XP (preview only, not recorded)` : 'Great match! Keep going.');
    } else {
      setWrong(next);
      setMsg('Not quite. Try again!');
      setTimeout(() => setWrong([]), 600);
    }
    setPicked([]);
  };
  if (!cards.length) return <Bubble text="Add pairs to see the game." />;
  return (
    <>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Cards">
        {cards.map((c) => {
          const isM = matched.includes(c.pair);
          const isP = picked.includes(c.key);
          const isW = wrong.includes(c.key);
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => tap(c.key, c.pair)}
              aria-pressed={isP}
              aria-label={`${c.side.kind === 'image' ? 'Picture' : 'Card'}: ${c.side.text}${isM ? ', matched' : ''}`}
              className={cn(
                'flex aspect-square items-center justify-center rounded-ctl border-b-4 bg-white p-1 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                isM ? 'border-success bg-success-soft' : isW ? 'border-error bg-error-soft' : isP ? 'border-primary ring-2 ring-primary' : 'border-[#F2D6A6] hover:-translate-y-0.5',
              )}
            >
              <CardFace side={c.side} />
            </button>
          );
        })}
      </div>
      <Bubble text={done ? `All matched! +${xp} XP (preview only, not recorded)` : msg} />
    </>
  );
}

function Memory({ game, xp, interactive }: GameProps) {
  const cards = useMemo(
    () => shuffle(game.config.pairs.flatMap((p) => [{ key: `${p.id}-a`, pair: p.id, side: p.a }, { key: `${p.id}-b`, pair: p.id, side: p.b }]), game.title + 'm', game.settings.shuffle),
    [game],
  );
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [msg, setMsg] = useState('Flip two cards. Can you remember where the pairs are?');
  useEffect(() => {
    if (open.length !== 2) return;
    const [a, b] = open.map((k) => cards.find((c) => c.key === k)!);
    const t = setTimeout(() => {
      if (a!.pair === b!.pair) {
        const m = [...matched, a!.pair];
        setMatched(m);
        setMsg(m.length === game.config.pairs.length ? `You found them all! +${xp} XP (preview only)` : 'A pair! Well remembered.');
      } else setMsg('Not a pair. Look again!');
      setOpen([]);
    }, 700);
    return () => clearTimeout(t);
  }, [open, cards, matched, game.config.pairs.length, xp]);
  if (!cards.length) return <Bubble text="Add pairs to see the game." />;
  return (
    <>
      <div className="grid grid-cols-4 gap-2">
        {cards.map((c) => {
          const shown = open.includes(c.key) || matched.includes(c.pair);
          return (
            <button
              key={c.key}
              type="button"
              disabled={!interactive || shown || open.length === 2}
              onClick={() => setOpen([...open, c.key])}
              aria-label={shown ? c.side.text : 'Face-down card'}
              className={cn(
                'flex aspect-square items-center justify-center rounded-ctl border-b-4 p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                matched.includes(c.pair) ? 'border-success bg-success-soft' : shown ? 'border-[#F2D6A6] bg-white' : 'border-[#C46F00] bg-accent text-white',
              )}
            >
              {shown ? <CardFace side={c.side} /> : <HelpCircle className="size-6" aria-hidden />}
            </button>
          );
        })}
      </div>
      <Bubble text={msg} />
    </>
  );
}

function DragDrop({ game, xp, interactive }: GameProps) {
  const items = useMemo(() => shuffle(game.config.items, game.title, game.settings.shuffle), [game]);
  const [sel, setSel] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('Tap an item, then tap the group it belongs to.');
  if (!items.length || !game.config.targets.length) return <Bubble text="Add items and targets to see the game." />;
  const drop = (targetId: string) => {
    if (!sel) return;
    const it = items.find((i) => i.id === sel)!;
    if (it.targetId === targetId) {
      const next = { ...placed, [it.id]: targetId };
      setPlaced(next);
      setMsg(Object.keys(next).length === items.length ? `All sorted! +${xp} XP (preview only)` : 'Yes! That goes there.');
    } else setMsg('Hmm, not that group. Try another!');
    setSel(null);
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {items
          .filter((i) => !placed[i.id])
          .map((i) => (
            <button
              key={i.id}
              type="button"
              disabled={!interactive}
              aria-pressed={sel === i.id}
              onClick={() => setSel(sel === i.id ? null : i.id)}
              className={cn('rounded-ctl border-b-4 border-[#F2D6A6] bg-white px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', sel === i.id && 'ring-2 ring-primary')}
            >
              {i.text}
            </button>
          ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {game.config.targets.map((t) => (
          <button key={t.id} type="button" onClick={() => drop(t.id)} disabled={!interactive} className="min-h-24 rounded-ctl border-2 border-dashed border-[#E0B36A] bg-white/60 p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="block text-xs font-bold uppercase text-warning">{t.label}</span>
            <span className="mt-1 flex flex-wrap gap-1">
              {items
                .filter((i) => placed[i.id] === t.id)
                .map((i) => (
                  <span key={i.id} className="rounded bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                    {i.text}
                  </span>
                ))}
            </span>
          </button>
        ))}
      </div>
      <Bubble text={msg} />
    </>
  );
}

function MathChallenge({ game, xp, interactive }: GameProps) {
  const { min, max, ops, count } = game.config.range;
  const qs = useMemo(() => {
    const r = seeded(`${game.title}-${min}-${max}-${ops.join('')}`);
    return Array.from({ length: Math.max(1, Math.min(count, 20)) }, () => {
      const op = ops[Math.floor(r() * ops.length)] ?? '+';
      let a = min + Math.floor(r() * (max - min + 1));
      let b = min + Math.floor(r() * (max - min + 1));
      if (op === '-' && b > a) [a, b] = [b, a];
      if (op === '÷') a = a * (b || 1);
      const ans = op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / (b || 1);
      return { text: `${a} ${op} ${b || 1}`, ans };
    });
  }, [game.title, min, max, ops, count]);
  const [i, setI] = useState(0);
  const [val, setVal] = useState('');
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState(`Solve ${qs.length} sums as fast as you can!`);
  const q = qs[i];
  if (!q) return <Bubble text={`Finished! ${score} of ${qs.length} correct. +${xp} XP (preview only)`} />;
  return (
    <>
      <form
        className="flex flex-col items-center gap-3 rounded-ctl bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!interactive || val === '') return;
          const ok = Number(val) === q.ans;
          setScore((s) => s + (ok ? 1 : 0));
          setMsg(ok ? 'Correct!' : `Oops, it was ${q.ans}.`);
          setVal('');
          setI(i + 1);
        }}
      >
        <p className="text-xs text-muted">
          Question {i + 1} of {qs.length} · Score {score}
        </p>
        <p className="font-heading text-3xl font-bold">{q.text} = ?</p>
        <div className="flex gap-2">
          <input aria-label="Your answer" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} className="h-10 w-24 rounded-ctl border border-line px-3 text-center text-lg" disabled={!interactive} />
          <button type="submit" disabled={!interactive} className="h-10 rounded-ctl bg-primary px-4 font-semibold text-white">
            Check
          </button>
        </div>
      </form>
      <Bubble text={msg} />
    </>
  );
}

function WordPuzzle({ game, xp, interactive }: GameProps) {
  const words = game.config.words;
  const [i, setI] = useState(0);
  const [val, setVal] = useState('');
  const [msg, setMsg] = useState('Read the clue and type the word.');
  const w = words[i];
  if (!words.length) return <Bubble text="Add words and clues to see the game." />;
  if (!w) return <Bubble text={`Puzzle solved! +${xp} XP (preview only)`} />;
  const letters = shuffle(w.word.toUpperCase().split(''), w.word, true);
  return (
    <>
      <form
        className="space-y-3 rounded-ctl bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!interactive) return;
          if (val.trim().toUpperCase() === w.word.toUpperCase()) {
            setMsg('Brilliant spelling!');
            setI(i + 1);
            setVal('');
          } else setMsg('Not yet. Check the letters!');
        }}
      >
        <p className="text-sm">
          <strong>Clue:</strong> {w.clue}
        </p>
        <div className="flex flex-wrap gap-1" aria-label="Letters">
          {letters.map((l, k) => (
            <span key={k} className="flex size-8 items-center justify-center rounded bg-primary-soft font-bold text-primary">
              {l}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input aria-label="Your word" value={val} onChange={(e) => setVal(e.target.value)} className="h-10 flex-1 rounded-ctl border border-line px-3 uppercase" disabled={!interactive} />
          <button type="submit" disabled={!interactive} className="h-10 rounded-ctl bg-primary px-4 font-semibold text-white">
            Check
          </button>
        </div>
      </form>
      <Bubble text={msg} />
    </>
  );
}
