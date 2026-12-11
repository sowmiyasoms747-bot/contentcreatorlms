import { useNavigate } from 'react-router-dom';
import { GamePreview } from '@/components/preview/GamePreview';
import { permissionReason } from '@/components/common/PermissionGate';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { StatusChip } from '@/components/ui/status-chip';
import { usePermission } from '@/hooks/useCreator';
import type { Lesson } from '@/types';
import type { GameSummary } from '@/types/api';
import { templateName } from '@/utils/course';

export function GameLessonPanel({ lesson, courseId, classNo, games, xp, readOnly, onChange, ensureSaved }: { lesson: Lesson; courseId: string; classNo: number; games: GameSummary[]; xp: number; readOnly: boolean; onChange: (p: Partial<Lesson>) => void; ensureSaved: () => Promise<unknown> }) {
  const navigate = useNavigate();
  const canGames = usePermission('configureGames');
  const reason = canGames ? null : permissionReason('configureGames');
  const game = games.find((g) => g.id === lesson.gameId);
  const link = `course=${courseId}&lesson=${lesson.id}`;
  const options = games.filter((g) => g.classNo === classNo);
  return (
    <div className="space-y-4">
      {game ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-3 rounded-card border border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{game.title}</p>
              <StatusChip status={game.status} size="sm" />
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted">Template</dt>
              <dd>{templateName(game.templateId)}</dd>
              <dt className="text-muted">Activity ID</dt>
              <dd>{game.id}</dd>
              <dt className="text-muted">Difficulty</dt>
              <dd>{game.settings.difficulty}</dd>
              <dt className="text-muted">XP (Super Admin)</dt>
              <dd>{xp} XP</dd>
            </dl>
            {game.status === 'Draft' && <p className="rounded-ctl bg-warning-soft px-3 py-2 text-xs font-medium text-warning">This activity is a draft. Open it and save it as ready to complete the lesson.</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={async () => { await ensureSaved(); navigate(`/games/${game.id}?${link}`); }} disabledReason={reason}>
                Configure game
              </Button>
              {!readOnly && (
                <Button variant="ghost" onClick={() => onChange({ gameId: undefined })}>
                  Detach
                </Button>
              )}
            </div>
          </div>
          <GamePreview game={game} xp={xp} compact />
        </div>
      ) : (
        <div className="rounded-card border border-dashed border-line p-5">
          <p className="font-semibold">No activity attached yet</p>
          <p className="mt-1 text-sm text-muted">Pick a template to build a new activity, or attach one you already made for Class {classNo}.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Button disabledReason={reason ?? (readOnly ? 'This version is read-only.' : null)} onClick={async () => { await ensureSaved(); navigate(`/games?${link}`); }}>
              Choose a template
            </Button>
            {options.length > 0 && (
              <Select
                aria-label="Attach an existing activity"
                className="sm:w-72"
                disabled={readOnly}
                value=""
                onChange={(e) => e.target.value && onChange({ gameId: e.target.value })}
                options={[{ value: '', label: 'Attach an existing activity…' }, ...options.map((g) => ({ value: g.id, label: `${g.title} · ${templateName(g.templateId)}` }))]}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
