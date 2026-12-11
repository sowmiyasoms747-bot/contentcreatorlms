import type { ColumnDef } from '@tanstack/react-table';
import { Copy, Eye, FilePen, MoreHorizontal, Plus, Trash2, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState } from '@/components/common/States';
import { SearchInput } from '@/components/forms/SearchInput';
import { DataTable, FilterBar } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { ProgressBar } from '@/components/ui/progress';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { CourseSummary } from '@/types/api';
import { formatTime, relativeTime } from '@/utils/format';
import { NewCourseModal } from './NewCourseModal';
import { courseService } from './service';

const TABS = [
  { value: 'all', label: 'All', match: () => true },
  { value: 'draft', label: 'Draft', match: (c: CourseSummary) => c.status === 'Draft' },
  { value: 'in-review', label: 'In review', match: (c: CourseSummary) => c.status === 'In review' || c.status === 'Submitted' },
  { value: 'changes-requested', label: 'Changes requested', match: (c: CourseSummary) => c.status === 'Changes requested' },
  { value: 'published', label: 'Published', match: (c: CourseSummary) => c.status === 'Published' || !!c.liveVersion },
];

export function CoverTile({ color, className = 'size-11' }: { color: string; className?: string }) {
  return <span aria-hidden className={`block shrink-0 rounded-ctl ${className}`} style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }} />;
}

export function lastEdited(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `Today, ${formatTime(iso)}`;
  return relativeTime(iso);
}

function RowMenu({ c, canCreate, onConfirm }: { c: CourseSummary; canCreate: boolean; onConfirm: (kind: 'delete' | 'withdraw', c: CourseSummary) => void }) {
  const navigate = useNavigate();
  const inReview = c.status === 'In review' || c.status === 'Submitted';
  const deletable = c.status === 'Draft' && !c.liveVersion;
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <Menu>
        <MenuTrigger asChild>
          <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${c.title}`}>
            <MoreHorizontal />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem icon={<FilePen />} onSelect={() => navigate(`/courses/${c.id}/build`)}>
            Open builder
          </MenuItem>
          <MenuItem icon={<Eye />} disabledReason={c.lessonCount === 0 ? 'Add a lesson first.' : null} onSelect={() => navigate(`/courses/${c.id}/preview`)}>
            Student preview
          </MenuItem>
          <MenuItem
            icon={<Copy />}
            disabledReason={canCreate ? null : permissionReason('createCourses')}
            onSelect={() => runAction(() => courseService.duplicate(c.id), `Duplicated ${c.title} as a new draft`)}
          >
            Duplicate
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Undo2 />} disabledReason={inReview ? null : 'Only a course in review can be withdrawn.'} onSelect={() => onConfirm('withdraw', c)}>
            Withdraw from review
          </MenuItem>
          <MenuItem
            icon={<Trash2 />}
            destructive
            disabledReason={deletable ? null : c.liveVersion ? 'Published courses cannot be deleted.' : 'Only drafts can be deleted. Withdraw it first.'}
            onSelect={() => onConfirm('delete', c)}
          >
            Delete draft
          </MenuItem>
        </MenuContent>
      </Menu>
    </span>
  );
}

async function runAction(fn: () => Promise<unknown>, ok: string) {
  try {
    await fn();
    toast.success(ok);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong.');
  }
}

export default function CoursesPage() {
  const isNew = useSearchParams()[0].get('new') === '1';
  useCrumbs(isNew ? [{ label: 'Home', to: '/dashboard' }, { label: 'My Courses', to: '/courses' }, { label: 'New course' }] : [{ label: 'Home', to: '/dashboard' }, { label: 'My Courses' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useUrlParam('tab', 'all');
  const [search, setSearch] = useUrlParam('q', '', { replace: true });
  const [cls, setCls] = useUrlParam('class', 'all');
  const [sort, setSort] = useUrlParam('sort', 'edited');
  const q = useQuery(() => courseService.list(), []);
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'withdraw'; course: CourseSummary } | null>(null);

  const all = useMemo(() => q.data ?? [], [q.data]);
  const rows = useMemo(() => {
    const t = TABS.find((x) => x.value === tab) ?? TABS[0]!;
    const term = search.trim().toLowerCase();
    const list = all.filter((c) => t.match(c) && (cls === 'all' || String(c.classNo) === cls) && (!term || c.title.toLowerCase().includes(term)));
    return [...list].sort((a, b) =>
      sort === 'title' ? a.title.localeCompare(b.title) : sort === 'completeness' ? b.completeness - a.completeness : b.updatedAt.localeCompare(a.updatedAt),
    );
  }, [all, tab, search, cls, sort]);

  const openNew = () => setParams((p) => { const n = new URLSearchParams(p); n.set('new', '1'); return n; });
  const closeNew = () =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete('new');
      n.delete('class');
      n.delete('chapter');
      return n;
    });

  const columns = useMemo<ColumnDef<CourseSummary, unknown>[]>(
    () => [
      {
        id: 'title',
        accessorKey: 'title',
        header: 'Course',
        cell: ({ row: { original: c } }) => (
          <span className="flex items-center gap-3">
            <CoverTile color={c.coverColor} />
            <span>
              <span className="block font-semibold text-ink">{c.title}</span>
              <span className="block text-xs text-muted">
                {c.id} · v{c.version}
                {c.liveVersion && c.liveVersion !== c.version ? ` · v${c.liveVersion} live` : ''}
              </span>
            </span>
          </span>
        ),
      },
      { id: 'class', accessorKey: 'classNo', header: 'Class', cell: ({ getValue }) => `Class ${getValue() as number}` },
      {
        id: 'structure',
        header: 'Structure',
        enableSorting: false,
        cell: ({ row: { original: c } }) => `${c.chapters.length} chapters · ${c.lessonCount} lessons`,
      },
      {
        id: 'completeness',
        accessorKey: 'completeness',
        header: 'Completeness',
        cell: ({ row: { original: c } }) => (
          <span className="block w-28">
            <ProgressBar value={c.completeness} size="sm" label={`${c.title} ${c.completeness}% complete`} />
            <span className="text-xs text-muted">{c.completeness}%</span>
          </span>
        ),
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row: { original: c } }) => (
          <span className="flex flex-col items-start gap-1">
            <StatusChip status={c.status === 'Submitted' ? 'In review' : c.status} />
            {c.availableForPackages && c.liveVersion && <span className="text-xs text-success">v{c.liveVersion} available for packages</span>}
          </span>
        ),
      },
      { id: 'updatedAt', accessorKey: 'updatedAt', header: 'Last edited', cell: ({ row: { original: c } }) => lastEdited(c.updatedAt) },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({ row: { original: c } }) => <RowMenu c={c} canCreate={me.permissions.createCourses} onConfirm={(kind, course) => setConfirm({ kind, course })} />,
      },
    ],
    [me.permissions.createCourses],
  );

  return (
    <>
      <PageHeader
        title="My Courses"
        subtitle="Courses you author for your allocated classes. Each course follows chapter → lesson."
        actions={
          me.permissions.createCourses ? (
            <Button onClick={openNew}>
              <Plus /> New course
            </Button>
          ) : (
            <Button disabledReason={permissionReason('createCourses')}>
              <Plus /> New course
            </Button>
          )
        }
      />
      <Tabs
        ariaLabel="Course status"
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={TABS.map((t) => ({ value: t.value, label: t.label, count: q.data ? all.filter(t.match).length : undefined }))}
      />
      <Card className="mb-4">
        <FilterBar className="border-0">
          <SearchInput label="Search courses" placeholder="Search courses" value={search} onChange={setSearch} className="sm:w-72" />
          <Select
            aria-label="Filter by class"
            className="sm:w-40"
            value={cls}
            onChange={(e) => setCls(e.target.value)}
            options={[{ value: 'all', label: 'All classes' }, ...me.classes.map((n) => ({ value: String(n), label: `Class ${n}` }))]}
          />
          <Select
            aria-label="Sort"
            className="sm:w-48"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'edited', label: 'Sort: Last edited' },
              { value: 'title', label: 'Sort: Title' },
              { value: 'completeness', label: 'Sort: Completeness' },
            ]}
          />
          <span className="text-[13px] text-muted sm:ml-auto">
            {me.subject} · {me.board}
          </span>
        </FilterBar>
      </Card>
      <Card className="overflow-hidden">
        {q.error && !q.data ? (
          <ErrorState message={q.error.message} onRetry={q.refetch} />
        ) : (
          <DataTable
            caption="My courses"
            data={rows}
            columns={columns}
            loading={q.loading && !q.data}
            getRowId={(c) => c.id}
            onRowClick={(c) => navigate(`/courses/${c.id}/build`)}
            empty={
              all.length === 0 ? (
                <EmptyState title="No courses yet" description="Start one from My Allocation: pick a chapter from your syllabus." action={<Button onClick={() => navigate('/allocation')}>Go to My Allocation</Button>} />
              ) : (
                <EmptyState title="No courses match" description="Try another tab, class or search." action={<Button variant="secondary" onClick={() => navigate('/courses')}>Clear filters</Button>} />
              )
            }
            mobileCard={(c) => (
              <div className="flex items-start gap-3">
                <CoverTile color={c.coverColor} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{c.title}</p>
                  <p className="text-xs text-muted">
                    Class {c.classNo} · {c.chapters.length} ch · {c.lessonCount} lessons · {lastEdited(c.updatedAt)}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <StatusChip status={c.status === 'Submitted' ? 'In review' : c.status} size="sm" />
                    {c.availableForPackages && c.liveVersion && <span className="ml-1.5 text-xs text-success">v{c.liveVersion} available for packages</span>}
                    <ProgressBar value={c.completeness} size="sm" className="w-20" label={`${c.completeness}% complete`} />
                    <span className="text-xs text-muted">{c.completeness}%</span>
                  </div>
                </div>
                <RowMenu c={c} canCreate={me.permissions.createCourses} onConfirm={(kind, course) => setConfirm({ kind, course })} />
              </div>
            )}
          />
        )}
      </Card>
      {params.get('new') === '1' && me.permissions.createCourses && <NewCourseModal onClose={closeNew} />}
      <ConfirmDialog
        open={confirm?.kind === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive
        title="Delete draft?"
        confirmLabel="Delete draft"
        description={
          <>
            <strong>{confirm?.course.title}</strong> ({confirm?.course.id}) and its {confirm?.course.lessonCount} lessons will be deleted. Linked games and quizzes stay in your library. This cannot be undone.
          </>
        }
        onConfirm={() => runAction(() => courseService.remove(confirm!.course.id), `Deleted ${confirm!.course.title}`)}
      />
      <ConfirmDialog
        open={confirm?.kind === 'withdraw'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Withdraw from review?"
        confirmLabel="Withdraw"
        description={
          <>
            <strong>
              {confirm?.course.title} v{confirm?.course.version}
            </strong>{' '}
            goes back to Draft so you can edit it. Super Admin stops reviewing it. You can submit again later.
          </>
        }
        onConfirm={() => runAction(() => courseService.withdraw(confirm!.course.id), `Withdrew ${confirm!.course.title} from review`)}
      />
    </>
  );
}
