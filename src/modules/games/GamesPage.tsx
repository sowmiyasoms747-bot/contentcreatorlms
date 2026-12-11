import type { ColumnDef } from '@tanstack/react-table';
import { Lock, MoreHorizontal, Trash2, FilePen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState, QueryView } from '@/components/common/States';
import { GamePreview } from '@/components/preview/GamePreview';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs } from '@/components/ui/tabs';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { allocationService } from '@/modules/allocation/service';
import { courseService } from '@/modules/courses/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { GameTemplate, TemplateId } from '@/types';
import type { GameSummary } from '@/types/api';
import { templateName } from '@/utils/course';
import { relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { sampleGame, TEMPLATE_ART } from './templates';
import { gameService } from './service';

export function templateAvailability(t: GameTemplate, classes: number[]): string | null {
  if (!t.enabledBySuperAdmin) return 'Disabled by Super Admin';
  const ok = classes.some((c) => c >= t.classMin && c <= t.classMax);
  return ok ? null : 'Not enabled for your classes';
}

export function TemplateArt({ id, dim }: { id: TemplateId; dim?: boolean }) {
  const a = TEMPLATE_ART[id];
  return (
    <div className={cn('flex h-[120px] items-center justify-center', dim && 'opacity-50')} style={{ background: a.bg }} aria-hidden>
      <div className="grid grid-cols-3 gap-2">
        {[1, 0, 1, 0, 1, 0].map((on, i) => (
          <span key={i} className="size-[34px] rounded-[9px]" style={{ background: (i % 2 === 0) === !!on ? '#fff' : a.fg }} />
        ))}
      </div>
    </div>
  );
}

export default function GamesPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Game Activities' }]);
  const me = useCreator();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const linkCourse = params.get('course');
  const linkLesson = params.get('lesson');
  const [tab, setTab] = useUrlParam('tab', 'templates');
  const templates = useQuery(() => allocationService.templates(), []);
  const games = useQuery(() => gameService.list(), []);
  const course = useQuery(() => courseService.get(linkCourse!), [linkCourse], !!linkCourse);
  const [preview, setPreview] = useState<GameTemplate | null>(null);
  const [del, setDel] = useState<GameSummary | null>(null);
  const canGames = me.permissions.configureGames;
  const classes = course.data ? [course.data.classNo] : me.classes;
  const linkQs = linkCourse && linkLesson ? `&course=${linkCourse}&lesson=${linkLesson}` : '';
  const lessonTitle = course.data?.chapters.flatMap((c) => c.lessons).find((l) => l.id === linkLesson)?.title;

  const columns = useMemo<ColumnDef<GameSummary, unknown>[]>(
    () => [
      {
        id: 'title',
        accessorKey: 'title',
        header: 'Activity',
        cell: ({ row: { original: g } }) => (
          <span>
            <span className="block font-semibold">{g.title}</span>
            <span className="text-xs text-muted">{g.id}</span>
          </span>
        ),
      },
      { id: 'template', accessorFn: (g) => templateName(g.templateId), header: 'Template' },
      { id: 'class', accessorKey: 'classNo', header: 'Class', cell: ({ getValue }) => `Class ${getValue() as number}` },
      { id: 'course', accessorFn: (g) => g.courseTitle ?? '', header: 'Used in', cell: ({ row: { original: g } }) => g.courseTitle ?? <span className="text-muted">Not attached</span> },
      { id: 'status', accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusChip status={getValue() as string} size="sm" /> },
      { id: 'updatedAt', accessorKey: 'updatedAt', header: 'Updated', cell: ({ getValue }) => relativeTime(getValue() as string) },
      {
        id: 'actions',
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: g } }) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu>
              <MenuTrigger asChild>
                <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${g.title}`}>
                  <MoreHorizontal />
                </Button>
              </MenuTrigger>
              <MenuContent>
                <MenuItem icon={<FilePen />} onSelect={() => navigate(`/games/${g.id}`)}>
                  Open
                </MenuItem>
                <MenuItem icon={<Trash2 />} destructive disabledReason={canGames ? null : permissionReason('configureGames')} onSelect={() => setDel(g)}>
                  Delete
                </MenuItem>
              </MenuContent>
            </Menu>
          </span>
        ),
      },
    ],
    [navigate, canGames],
  );

  return (
    <>
      <PageHeader
        title="Game Activities"
        subtitle="Pick a reusable template and add your own syllabus questions. No game code needed."
        actions={
          <Button variant="secondary" onClick={() => setTab('mine')}>
            My game activities ({games.data?.length ?? '…'})
          </Button>
        }
      />
      <PermissionBanner permission="configureGames" />
      {linkCourse && linkLesson && (
        <div className="mb-4 flex flex-col gap-2 rounded-card bg-info-soft px-4 py-3 text-sm sm:flex-row sm:items-center">
          <p className="flex-1 text-ink">
            Choose a template for <strong>{lessonTitle ?? 'the lesson'}</strong> in <strong>{course.data?.title ?? linkCourse}</strong> (Class {course.data?.classNo ?? '…'}). The activity will be attached when you save it.
          </p>
          <Link to={`/courses/${linkCourse}/build/${linkLesson}`} className="font-semibold text-primary hover:underline">
            Back to builder
          </Link>
        </div>
      )}
      <Tabs
        ariaLabel="Game activity views"
        className="mb-5"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'templates', label: 'Templates' },
          { value: 'mine', label: 'My activities', count: games.data?.length },
        ]}
      />
      {tab === 'templates' ? (
        <QueryView
          q={templates}
          skeleton={
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-[236px] rounded-card" />
              ))}
            </div>
          }
        >
          {(list) => (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((t) => {
                const locked = templateAvailability(t, classes);
                const reason = locked ? `${locked}.` : canGames ? null : permissionReason('configureGames');
                return (
                  <Card key={t.id} className={cn('overflow-hidden', locked && 'bg-[#F7F9FC]')}>
                    <TemplateArt id={t.id} dim={!!locked} />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className={cn('font-sans text-[16px] font-semibold', locked ? 'text-muted' : 'text-ink')}>{t.name}</h2>
                        {locked ? (
                          <StatusChip tone="neutral" size="sm">
                            <Lock className="size-3" aria-hidden /> Locked
                          </StatusChip>
                        ) : (
                          <StatusChip status="Available" size="sm" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[13px] text-muted">
                        Age group Classes {t.classMin}–{t.classMax}
                        {locked ? ` · ${locked}` : ''}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setPreview(t)}>
                          Preview
                        </Button>
                        <Button size="sm" disabledReason={reason} onClick={() => navigate(`/games/new?template=${t.id}${linkQs}`)}>
                          Use template
                        </Button>
                        {locked && <span className="text-xs text-muted">{locked === 'Disabled by Super Admin' ? locked : 'Not enabled for your classes'}</span>}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </QueryView>
      ) : (
        <Card className="overflow-hidden">
          {games.error && !games.data ? (
            <ErrorState message={games.error.message} onRetry={games.refetch} />
          ) : (
            <DataTable
              caption="My game activities"
              data={games.data ?? []}
              loading={games.loading && !games.data}
              columns={columns}
              getRowId={(g) => g.id}
              onRowClick={(g) => navigate(`/games/${g.id}`)}
              initialSort={[{ id: 'updatedAt', desc: true }]}
              empty={<EmptyState title="No activities yet" description="Pick a template to build your first practice game." action={<Button onClick={() => setTab('templates')}>Browse templates</Button>} />}
              mobileCard={(g) => (
                <div>
                  <p className="font-semibold">{g.title}</p>
                  <p className="text-xs text-muted">
                    {templateName(g.templateId)} · Class {g.classNo} · {g.courseTitle ?? 'Not attached'}
                  </p>
                  <StatusChip status={g.status} size="sm" className="mt-1.5" />
                </div>
              )}
            />
          )}
        </Card>
      )}
      <Modal open={!!preview} onOpenChange={(o) => !o && setPreview(null)} title={`${preview?.name ?? ''} preview`} description="A sample of what learners see. Try it: it is playable." size="md">
        {preview && <GamePreview game={sampleGame(preview.id)} xp={15} />}
      </Modal>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        destructive
        title="Delete activity?"
        confirmLabel="Delete activity"
        description={
          <>
            <strong>{del?.title}</strong> ({del?.id}) will be deleted{del?.courseTitle ? ` and detached from ${del.courseTitle}` : ''}. This cannot be undone.
          </>
        }
        onConfirm={async () => {
          try {
            await gameService.remove(del!.id);
            toast.success(`Deleted ${del!.title}`);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not delete.');
          }
        }}
      />
    </>
  );
}
