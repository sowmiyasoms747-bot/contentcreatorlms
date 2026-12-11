import { FileText, Gamepad2, PlayCircle, SquareCheckBig, Type } from 'lucide-react';
import type { LessonType } from '@/types';
import { cn } from '@/utils/cn';

const map: Record<LessonType, { bg: string; fg: string; Icon: typeof Type; label: string }> = {
  theory: { bg: 'bg-[#E9F0FF]', fg: 'text-[#1650D8]', Icon: Type, label: 'Theory' },
  video: { bg: 'bg-[#FDECEC]', fg: 'text-[#C0262D]', Icon: PlayCircle, label: 'Video' },
  game: { bg: 'bg-[#E5F6EE]', fg: 'text-[#0F7B4F]', Icon: Gamepad2, label: 'Game' },
  quiz: { bg: 'bg-[#FFF3DC]', fg: 'text-[#8A5300]', Icon: SquareCheckBig, label: 'Quiz' },
  resource: { bg: 'bg-[#EFEAFB]', fg: 'text-[#5B3DB8]', Icon: FileText, label: 'Resource' },
};

export function LessonTypeIcon({ type, size = 'md', className }: { type: LessonType; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const m = map[type];
  const s = { sm: 'size-7 [&_svg]:size-3.5', md: 'size-9 [&_svg]:size-[18px]', lg: 'size-11 [&_svg]:size-5' }[size];
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-[9px]', m.bg, m.fg, s, className)} aria-label={m.label} role="img">
      <m.Icon aria-hidden />
    </span>
  );
}

export const lessonTypeStyle = map;
