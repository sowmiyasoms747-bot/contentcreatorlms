import { describe, expect, it } from 'vitest';
import type { SyllabusChapter } from '@/types';
import { parseCsv, toCsv } from '@/utils/csv';
import { CSV_HEADER, parseQuestionCsv, templateCsv } from './csvImport';

const chapters: SyllabusChapter[] = [{ id: 'SYL-MATH-4-06', board: 'CBSE', subject: 'Mathematics', classNo: 4, number: 6, title: 'Halves and quarters' }];
const ctx = { classes: [4], chapters };

describe('CSV helpers', () => {
  it('round-trips quotes, commas and new lines', () => {
    const text = toCsv(['a', 'b'], [['x, y', 'say "hi"'], ['line\nbreak', 3]]);
    expect(parseCsv(text)).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['line\nbreak', '3']]);
  });
});

describe('question CSV import', () => {
  it('accepts every row of the downloadable template', () => {
    const { rows, headerError } = parseQuestionCsv(templateCsv(), ctx);
    expect(headerError).toBeUndefined();
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.question && r.errors.length === 0)).toBe(true);
    const multi = rows[1]!.question!;
    expect(multi.type).toBe('mcq-multi');
    expect(multi.options.filter((o) => o.correct).map((o) => o.text)).toEqual(['2/4', '3/6']);
  });

  it('reports row errors with line numbers and keeps valid rows', () => {
    const csv = toCsv(CSV_HEADER, [
      ['4', '6', 'mcq', 'Valid one', '1', '2', '', '', 'A', '1', 'Easy', '', ''],
      ['9', '6', 'mcq', 'Wrong class', '1', '2', '', '', 'A', '1', 'Easy', '', ''],
      ['4', '6', 'mcq', 'Two answers', '1', '2', '', '', 'A;B', '1', 'Easy', '', ''],
      ['4', '6', 'true-false', 'Bad answer', '', '', '', '', 'maybe', '1', 'Easy', '', ''],
      ['4', '6', 'essay', 'Bad type', '', '', '', '', 'x', '1', 'Easy', '', ''],
      ['4', '6', 'fill-blank', '', '', '', '', '', 'half', '1', 'Easy', '', ''],
    ]);
    const { rows } = parseQuestionCsv(csv, ctx);
    expect(rows.map((r) => [r.line, !!r.question])).toEqual([
      [2, true],
      [3, false],
      [4, false],
      [5, false],
      [6, false],
      [7, false],
    ]);
    expect(rows[1]!.errors[0]).toMatch(/not allocated/);
    expect(rows[2]!.errors.join()).toMatch(/only have one correct/);
    expect(rows[3]!.errors.join()).toMatch(/True or False/);
    expect(rows[4]!.errors.join()).toMatch(/not supported/);
    expect(rows[5]!.errors.join()).toMatch(/text is required/i);
  });

  it('rejects a file with missing columns', () => {
    expect(parseQuestionCsv('class,question\n4,hello', ctx).headerError).toMatch(/Missing column/);
    expect(parseQuestionCsv('', ctx).headerError).toMatch(/empty/);
  });
});
