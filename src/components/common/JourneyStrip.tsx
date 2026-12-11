import { ArrowRight } from 'lucide-react';
import { LessonTypeIcon } from './LessonTypeIcon';
import type { LessonType } from '@/types';

const steps: { type: LessonType; label: string }[] = [
  { type: 'theory', label: 'Theory' },
  { type: 'video', label: 'Video' },
  { type: 'game', label: 'Practice game' },
  { type: 'quiz', label: 'Quiz' },
];

export function JourneyStrip({ note = true }: { note?: boolean }) {
  return (
    <div>
      <ol className="flex flex-wrap items-center gap-2" aria-label="Learning journey">
        {steps.map((s, i) => (
          <li key={s.type} className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-ctl border border-line bg-surface px-3 py-2 text-sm font-medium text-ink">
              <LessonTypeIcon type={s.type} size="sm" className="size-6" />
              {s.label}
            </span>
            {i < steps.length - 1 && <ArrowRight className="size-3.5 text-muted" aria-hidden />}
          </li>
        ))}
      </ol>
      {note && (
        <p className="mt-2 inline-flex rounded-ctl border border-line bg-surface px-3 py-2 text-[13px] font-medium text-muted">
          Competition and treasure (set by Super Admin)
        </p>
      )}
    </div>
  );
}
