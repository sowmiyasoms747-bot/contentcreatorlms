import type { ColumnDef } from '@tanstack/react-table';
import { Download, FileText } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { KpiCard } from '@/components/common/KpiCard';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState } from '@/components/common/States';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Segmented } from '@/components/ui/tabs';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { useCrumbs } from '@/store/chrome';
import type { AnalyticsData, AnalyticsRow } from '@/types/api';
import { downloadText, toCsv } from '@/utils/csv';
import { formatNumber } from '@/utils/format';
import { analyticsService } from './service';

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'year', label: 'This year' },
] as const;
type Range = (typeof RANGES)[number]['value'];

// Chart tokens: single series uses the brand primary; grid and axes stay recessive.
const SERIES = '#1650D8';
const GRID = '#E1E7F2';
const AXIS = '#53627F';

export function analyticsCsv(d: AnalyticsData): string {
  return toCsv(
    ['Course ID', 'Course', 'Class', 'Live version', 'Schools', 'Learners', 'Completion %', 'Average score %', 'Rating', 'Games played'],
    d.rows.map((r) => [r.id, r.title, r.classNo, `v${r.version}`, r.schools, r.learners, r.completion, r.avgScore, r.rating, r.gamesPlayed]),
  );
}

const shortDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function ChartTooltip({ active, payload, label, unit, labelFormat }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string; labelFormat?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-ctl border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="font-semibold text-ink">{labelFormat && label ? labelFormat(label) : label}</p>
      <p className="text-muted">
        <span className="font-semibold text-ink">{formatNumber(payload[0]!.value)}</span> {unit}
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Analytics' }]);
  const [range, setRange] = useUrlParam('range', '30');
  const [course, setCourse] = useUrlParam('course', 'all');
  const q = useQuery(() => analyticsService.get(range, course), [range, course]);
  const d = q.data;

  const columns = useMemo<ColumnDef<AnalyticsRow, unknown>[]>(
    () => [
      {
        id: 'title',
        accessorKey: 'title',
        header: 'Course',
        cell: ({ row: { original: r } }) => (
          <span>
            <Link to={`/courses/${r.id}/preview`} className="block font-semibold text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
              {r.title}
            </Link>
            <span className="text-xs text-muted">
              Class {r.classNo} · live v{r.version}
            </span>
          </span>
        ),
      },
      { id: 'schools', accessorKey: 'schools', header: 'Schools' },
      { id: 'learners', accessorKey: 'learners', header: 'Learners', cell: ({ getValue }) => formatNumber(getValue() as number) },
      { id: 'completion', accessorKey: 'completion', header: 'Completion', cell: ({ getValue }) => `${getValue() as number}%` },
      { id: 'avgScore', accessorKey: 'avgScore', header: 'Avg score', cell: ({ getValue }) => `${getValue() as number}%` },
      { id: 'gamesPlayed', accessorKey: 'gamesPlayed', header: 'Games played', cell: ({ getValue }) => formatNumber(getValue() as number) },
      { id: 'rating', accessorKey: 'rating', header: 'Rating', cell: ({ getValue }) => `${(getValue() as number).toFixed(1)} / 5` },
    ],
    [],
  );

  const exportCsv = () => {
    if (!d) return;
    const name = `als-analytics-${course === 'all' ? 'all-courses' : course}-${range === 'year' ? 'this-year' : `${range}d`}.csv`;
    downloadText(name, analyticsCsv(d));
    toast.success(`Downloaded ${name}`);
  };

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="How learners use your published courses. Demo figures are generated from mock data."
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabledReason={!d ? 'Loading…' : d.rows.length ? null : 'No published courses in this view.'}>
              <Download /> Export CSV
            </Button>
            <Button variant="secondary" disabledReason="PDF export is unavailable in demo.">
              <FileText /> PDF (unavailable in demo)
            </Button>
          </>
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented<Range> ariaLabel="Date range" items={[...RANGES]} value={(RANGES.some((r) => r.value === range) ? range : '30') as Range} onChange={setRange} />
        <Select
          aria-label="Course"
          className="sm:w-72"
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          options={[{ value: 'all', label: 'All published courses' }, ...(d?.courses ?? []).map((c) => ({ value: c.id, label: c.title }))]}
        />
      </div>

      {q.error && !d ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !d ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[104px] rounded-card" />
            ))}
          </div>
          <Skeleton className="h-[300px] rounded-card" />
        </div>
      ) : d.rows.length === 0 ? (
        <Card>
          <EmptyState title="No published courses yet" description="Analytics appear once a course is approved and used by schools." />
        </Card>
      ) : (
        <div className={q.loading ? 'opacity-70 transition-opacity' : 'transition-opacity'} aria-busy={q.loading}>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Active learners" value={formatNumber(d.kpis.learners)} hint={`Last ${range === 'year' ? 'year to date' : `${range} days`}`} />
            <KpiCard label="Course completion" value={`${d.kpis.completion}%`} hint="Weighted by learners" />
            <KpiCard label="Average quiz score" value={`${d.kpis.avgScore}%`} />
            <KpiCard label="Practice games played" value={formatNumber(d.kpis.gamesPlayed)} />
          </div>
          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Learning journey completion" subtitle="Share of learners who finished each lesson step (%)" />
              <div className="h-[260px] px-3 pb-4" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.journey} margin={{ top: 22, right: 12, left: -12, bottom: 0 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="step" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: AXIS, fontSize: 12 }} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: AXIS, fontSize: 12 }} />
                    <Tooltip cursor={{ fill: '#F4F7FB' }} content={<ChartTooltip unit="% completed" />} />
                    <Bar dataKey="completion" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                      <LabelList dataKey="completion" position="top" formatter={(v: unknown) => `${v}%`} style={{ fill: '#0D1B3E', fontSize: 12, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="sr-only">
                <caption>Learning journey completion</caption>
                <tbody>
                  {d.journey.map((j) => (
                    <tr key={j.step}>
                      <th scope="row">{j.step}</th>
                      <td>{j.completion}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card>
              <CardHeader title="Active learners per day" subtitle={range === 'year' ? 'Sampled across the year' : `Last ${range} days`} />
              <div className="h-[260px] px-3 pb-4" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={d.trend} margin={{ top: 12, right: 16, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={36} tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: AXIS, fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: AXIS, fontSize: 12 }} width={44} allowDecimals={false} />
                    <Tooltip cursor={{ stroke: AXIS, strokeDasharray: '3 3' }} content={<ChartTooltip unit="active learners" labelFormat={shortDate} />} />
                    <Line type="linear" dataKey="activeLearners" stroke={SERIES} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="sr-only">
                Active learners ranged from {Math.min(...d.trend.map((t) => t.activeLearners))} to {Math.max(...d.trend.map((t) => t.activeLearners))} per day over the period.
              </p>
            </Card>
          </div>
          <div className="mb-4 grid gap-4 xl:grid-cols-[1fr_1.6fr]">
            <Card>
              <CardHeader title="Hardest questions" subtitle="Lowest share answered correctly" />
              {d.hardest.length === 0 ? (
                <p className="px-5 pb-5 pt-3 text-sm text-muted">No quiz answers in this view yet.</p>
              ) : (
                <ol className="mt-2 divide-y divide-line px-5 pb-3">
                  {d.hardest.map((h) => (
                    <li key={h.id} className="flex items-start gap-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <Link to={`/question-bank?q=${encodeURIComponent(h.id)}`} className="line-clamp-2 text-sm font-medium text-primary hover:underline">
                          {h.text}
                        </Link>
                        <span className="text-xs text-muted">
                          {h.id} · {h.quizTitle}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold text-ink">{h.correctRate}%</span>
                        <span className="text-[11px] text-muted">correct</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card className="overflow-hidden">
              <CardHeader title="Courses" subtitle="Published versions only" />
              <DataTable
                caption="Course analytics"
                data={d.rows}
                columns={columns}
                getRowId={(r) => r.id}
                urlPaging={false}
                initialSort={[{ id: 'learners', desc: true }]}
                mobileCard={(r) => (
                  <div>
                    <p className="font-semibold">{r.title}</p>
                    <p className="text-xs text-muted">
                      {formatNumber(r.learners)} learners · {r.completion}% completion · {r.avgScore}% avg score
                    </p>
                  </div>
                )}
              />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
