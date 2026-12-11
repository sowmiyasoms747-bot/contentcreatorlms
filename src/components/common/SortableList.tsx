import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

/**
 * Drag to reorder, keyboard accessible (focus the handle, Space to pick up, arrows to move, Space to drop, Esc to cancel).
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  label,
  disabled,
  className,
}: {
  items: T[];
  onReorder: (next: T[]) => void;
  renderItem: (item: T, handle: ReactNode, index: number) => ReactNode;
  label: (item: T) => string;
  disabled?: boolean;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = items.findIndex((i) => i.id === e.active.id);
    const to = items.findIndex((i) => i.id === e.over!.id);
    if (from >= 0 && to >= 0) onReorder(arrayMove(items, from, to));
  };
  const name = (id: UniqueIdentifier) => {
    const it = items.find((i) => i.id === id);
    return it ? label(it) : String(id);
  };
  const pos = (id: UniqueIdentifier) => items.findIndex((i) => i.id === id) + 1;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: 'To pick up, press Space or Enter. Use the arrow keys to move. Press Space or Enter again to drop, or Escape to cancel.' },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${name(active.id)}, position ${pos(active.id)} of ${items.length}.`,
          onDragOver: ({ active, over }) => (over ? `${name(active.id)} moved to position ${pos(over.id)} of ${items.length}.` : undefined),
          onDragEnd: ({ active, over }) => (over ? `${name(active.id)} dropped at position ${pos(over.id)}.` : `${name(active.id)} dropped.`),
          onDragCancel: ({ active }) => `Reorder cancelled. ${name(active.id)} returned.`,
        },
      }}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy} disabled={disabled}>
        <div className={className}>
          {items.map((it, i) => (
            <SortableRow key={it.id} id={it.id} label={label(it)} disabled={disabled}>
              {(handle) => renderItem(it, handle, i)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, label, disabled, children }: { id: string; label: string; disabled?: boolean; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const handle = disabled ? (
    <span className="w-6" aria-hidden />
  ) : (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`Reorder ${label}`}
      className="flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[#9AA6BE] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', isDragging && 'z-10 opacity-90 shadow-pop')}
    >
      {children(handle)}
    </div>
  );
}
