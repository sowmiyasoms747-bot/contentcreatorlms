import { CheckCircle2, MoreHorizontal, Pencil, Plus, Trash2, ArrowRightLeft } from 'lucide-react';
import { LessonTypeIcon } from '@/components/common/LessonTypeIcon';
import { SortableList } from '@/components/common/SortableList';
import { Button } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { StatusChip } from '@/components/ui/status-chip';
import type { CourseChapter, LessonType } from '@/types';
import { lessonHasContent, lessonMeta, LESSON_TYPE_LABEL, type ContentLookup } from '@/utils/course';
import { cn } from '@/utils/cn';

export const ADDABLE: { type: LessonType; label: string; hint: string }[] = [
  { type: 'theory', label: 'Theory', hint: 'Text, images, examples' },
  { type: 'video', label: 'Video', hint: 'Upload or link a video' },
  { type: 'resource', label: 'Resource', hint: 'PDF, PPT, Word, SCORM, audio' },
  { type: 'game', label: 'Practice game', hint: 'Pick a template, add questions' },
  { type: 'quiz', label: 'Quiz or test', hint: 'From question bank or new' },
];

export interface OutlineProps {
  chapters: CourseChapter[];
  ctx: ContentLookup;
  selectedLessonId?: string;
  readOnly: boolean;
  onSelect: (lessonId: string) => void;
  onReorderChapters: (next: CourseChapter[]) => void;
  onReorderLessons: (chapterId: string, next: CourseChapter['lessons']) => void;
  onAddLesson: (chapterIndex: number, type: LessonType) => void;
  onAddChapter: () => void;
  onRenameChapter: (chapterIndex: number) => void;
  onDeleteChapter: (chapterIndex: number) => void;
  onMoveLesson: (lessonId: string, toChapterIndex: number) => void;
  addDisabledReason: (type: LessonType) => string | null;
}

export function Outline(p: OutlineProps) {
  return (
    <div className="space-y-3">
      <SortableList
        items={p.chapters}
        label={(c) => `chapter ${c.title}`}
        disabled={p.readOnly}
        onReorder={p.onReorderChapters}
        className="space-y-3"
        renderItem={(chapter, handle, ci) => (
          <section className="overflow-hidden rounded-card border border-line bg-surface" aria-label={`Chapter ${ci + 1}: ${chapter.title}`}>
            <header className="flex items-center gap-1.5 border-b border-line bg-[#F8FAFD] px-3 py-2.5">
              {handle}
              <h3 className="min-w-0 flex-1 truncate font-sans text-[15px] font-semibold text-ink">
                {ci + 1}. {chapter.title}
              </h3>
              <span className="shrink-0 text-[13px] text-muted">{chapter.lessons.length} lessons</span>
              {!p.readOnly && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button size="icon-sm" variant="subtle" aria-label={`Chapter ${ci + 1} actions`}>
                      <MoreHorizontal />
                    </Button>
                  </MenuTrigger>
                  <MenuContent>
                    <MenuItem icon={<Pencil />} onSelect={() => p.onRenameChapter(ci)}>
                      Rename chapter
                    </MenuItem>
                    <MenuItem icon={<Trash2 />} destructive disabledReason={p.chapters.length <= 1 ? 'A course needs at least one chapter.' : null} onSelect={() => p.onDeleteChapter(ci)}>
                      Delete chapter
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )}
            </header>
            <SortableList
              items={chapter.lessons}
              label={(l) => `lesson ${l.title || 'Untitled'}`}
              disabled={p.readOnly}
              onReorder={(next) => p.onReorderLessons(chapter.id, next)}
              renderItem={(lesson, lHandle) => {
                const selected = lesson.id === p.selectedLessonId;
                const done = lessonHasContent(lesson, p.ctx);
                return (
                  <div className={cn('group relative flex items-center gap-1.5 border-b border-line pr-2', selected ? 'bg-primary-soft/60' : 'bg-surface hover:bg-[#FAFBFE]')}>
                    {selected && <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden />}
                    <span className="pl-2">{lHandle}</span>
                    <button
                      type="button"
                      onClick={() => p.onSelect(lesson.id)}
                      aria-current={selected ? 'true' : undefined}
                      className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    >
                      <LessonTypeIcon type={lesson.type} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-ink">{lesson.title || 'Untitled lesson'}</span>
                        <span className="block truncate text-[13px] text-muted">{lessonMeta(lesson, p.ctx)}</span>
                      </span>
                      {done ? (
                        <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Complete" />
                      ) : (
                        <StatusChip status="Draft" size="sm" />
                      )}
                    </button>
                    {!p.readOnly && p.chapters.length > 1 && (
                      <Menu>
                        <MenuTrigger asChild>
                          <Button size="icon-sm" variant="subtle" aria-label={`Move ${lesson.title} to another chapter`} className="opacity-60 group-hover:opacity-100">
                            <ArrowRightLeft className="!size-3.5" />
                          </Button>
                        </MenuTrigger>
                        <MenuContent>
                          <MenuLabel>Move to chapter</MenuLabel>
                          {p.chapters.map((c, i) =>
                            i === ci ? null : (
                              <MenuItem key={c.id} onSelect={() => p.onMoveLesson(lesson.id, i)}>
                                {i + 1}. {c.title}
                              </MenuItem>
                            ),
                          )}
                        </MenuContent>
                      </Menu>
                    )}
                  </div>
                );
              }}
            />
            {!p.readOnly && (
              <Menu>
                <MenuTrigger asChild>
                  <button type="button" className="flex w-full items-center gap-2 px-4 py-3 text-[15px] font-semibold text-primary hover:bg-primary-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
                    <Plus className="size-4" /> Add lesson
                  </button>
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuLabel>Add to chapter {ci + 1}</MenuLabel>
                  <MenuSeparator />
                  {ADDABLE.map((a) => (
                    <MenuItem key={a.type} icon={<LessonTypeIcon type={a.type} size="sm" className="size-6" />} disabledReason={p.addDisabledReason(a.type)} onSelect={() => p.onAddLesson(ci, a.type)}>
                      {LESSON_TYPE_LABEL[a.type]}
                    </MenuItem>
                  ))}
                </MenuContent>
              </Menu>
            )}
          </section>
        )}
      />
      {!p.readOnly && (
        <Button variant="secondary" className="h-11 w-full" onClick={p.onAddChapter}>
          <Plus /> Add chapter
        </Button>
      )}
    </div>
  );
}
