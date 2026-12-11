import type { GameConfig, GameSettings, TemplateId } from '@/types';
import type { PreviewGame } from '@/components/preview/GamePreview';

export const TEMPLATE_ART: Record<TemplateId, { bg: string; fg: string }> = {
  'match-pairs': { bg: '#E5F6EE', fg: '#2E8B5E' },
  'drag-drop': { bg: '#E9F0FF', fg: '#3567E0' },
  'memory-cards': { bg: '#FFF3DC', fg: '#A06A1E' },
  'math-challenge': { bg: '#FDECEC', fg: '#C9474D' },
  'word-puzzle': { bg: '#EFEAFB', fg: '#7A57CC' },
  'quiz-challenge': { bg: '#E6F1F3', fg: '#7FB0BE' },
};

export const PAIR_LIMITS: Partial<Record<TemplateId, [number, number]>> = {
  'match-pairs': [4, 10],
  'memory-cards': [3, 8],
};

export const DEFAULT_SETTINGS: GameSettings = { difficulty: 'Easy', timeLimit: 'No limit', attempts: 'Unlimited', shuffle: true, readAloud: true };

export function emptyConfig(): GameConfig {
  return { pairs: [], items: [], targets: [], range: { min: 1, max: 10, ops: ['+'], count: 10 }, words: [], questionIds: [] };
}

let n = 0;
const id = (p: string) => `${p}-${Date.now().toString(36)}-${(n++).toString(36)}`;

export function starterConfig(t: TemplateId): GameConfig {
  const c = emptyConfig();
  if (t === 'match-pairs' || t === 'memory-cards') {
    c.pairs = [
      { id: id('p'), a: { kind: 'image', text: 'pizza, 1 of 4 shaded' }, b: { kind: 'text', text: '¼' } },
      { id: id('p'), a: { kind: 'image', text: 'bar, 1 of 2 shaded' }, b: { kind: 'text', text: '½' } },
      { id: id('p'), a: { kind: 'image', text: 'circle, 3 of 4 shaded' }, b: { kind: 'text', text: '¾' } },
      { id: id('p'), a: { kind: 'text', text: 'one third' }, b: { kind: 'text', text: '⅓' } },
    ];
  }
  if (t === 'drag-drop') {
    const t1 = id('t');
    const t2 = id('t');
    c.targets = [
      { id: t1, label: 'Less than half' },
      { id: t2, label: 'More than half' },
    ];
    c.items = [
      { id: id('i'), text: '¼', targetId: t1 },
      { id: id('i'), text: '¾', targetId: t2 },
      { id: id('i'), text: '⅓', targetId: t1 },
    ];
  }
  if (t === 'word-puzzle') {
    c.words = [
      { id: id('w'), word: 'HALF', clue: 'One of two equal parts' },
      { id: id('w'), word: 'QUARTER', clue: 'One of four equal parts' },
    ];
  }
  return c;
}

export function sampleGame(t: TemplateId): PreviewGame {
  return { templateId: t, title: 'Sample activity', config: starterConfig(t), settings: { ...DEFAULT_SETTINGS } };
}

/** Returns a list of problems; empty means the activity can be saved as Ready. */
export function validateGame(title: string, t: TemplateId, c: GameConfig): string[] {
  const errs: string[] = [];
  if (!title.trim()) errs.push('Give the activity a title.');
  const lim = PAIR_LIMITS[t];
  if (lim) {
    if (c.pairs.length < lim[0] || c.pairs.length > lim[1]) errs.push(`Use between ${lim[0]} and ${lim[1]} pairs (now ${c.pairs.length}).`);
    if (c.pairs.some((p) => !p.a.text.trim() || !p.b.text.trim())) errs.push('Fill in both cards of every pair.');
    const bs = c.pairs.map((p) => p.b.text.trim().toLowerCase());
    if (new Set(bs).size !== bs.length) errs.push('Card B values must be different from each other.');
  }
  if (t === 'drag-drop') {
    if (c.targets.length < 2) errs.push('Add at least two groups.');
    if (c.targets.some((x) => !x.label.trim())) errs.push('Every group needs a name.');
    if (c.items.length < 2) errs.push('Add at least two items.');
    if (c.items.some((x) => !x.text.trim() || !c.targets.some((tg) => tg.id === x.targetId))) errs.push('Every item needs text and a group.');
  }
  if (t === 'math-challenge') {
    if (!(c.range.min < c.range.max)) errs.push('Smallest number must be less than the largest.');
    if (c.range.ops.length === 0) errs.push('Pick at least one operation.');
    if (c.range.count < 5 || c.range.count > 20) errs.push('Use 5 to 20 questions.');
  }
  if (t === 'word-puzzle') {
    if (c.words.length < 2) errs.push('Add at least two words.');
    if (c.words.some((w) => !/^[A-Za-z]{3,12}$/.test(w.word.trim()))) errs.push('Words must be 3–12 letters, no spaces or numbers.');
    if (c.words.some((w) => !w.clue.trim())) errs.push('Every word needs a clue.');
  }
  if (t === 'quiz-challenge' && c.questionIds.length < 3) errs.push('Pick at least three questions.');
  return errs;
}
