import * as C from '@radix-ui/react-checkbox';
import * as S from '@radix-ui/react-switch';
import { Check, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  id,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  checked: boolean | 'indeterminate';
  onCheckedChange: (v: boolean) => void;
  label?: ReactNode;
  id?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}) {
  const box = (
    <C.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onCheckedChange={(v) => onCheckedChange(v === true)}
      className="peer flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-[#B8C3D9] bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary"
    >
      <C.Indicator className="text-white">
        {checked === 'indeterminate' ? <Minus className="size-3.5" /> : <Check className="size-3.5" strokeWidth={3} />}
      </C.Indicator>
    </C.Root>
  );
  if (!label) return box;
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink', disabled && 'cursor-not-allowed opacity-60', className)}>
      {box}
      <span>{label}</span>
    </label>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
  id,
  description,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  id?: string;
  description?: ReactNode;
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-start gap-3 text-sm text-ink', disabled && 'cursor-not-allowed opacity-60')}>
      <S.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-[#C9D2E3] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 data-[state=checked]:bg-primary"
      >
        <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform duration-150 data-[state=checked]:translate-x-[18px]" />
      </S.Root>
      <span>
        <span className="block">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Radio({
  name,
  value,
  checked,
  onChange,
  label,
  disabled,
  tone = 'primary',
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  label: ReactNode;
  disabled?: boolean;
  tone?: 'primary' | 'success';
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2.5 text-sm', disabled && 'cursor-not-allowed opacity-60')}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className={cn(
          'size-[18px] cursor-pointer appearance-none rounded-full border border-[#B8C3D9] bg-surface transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
          tone === 'success' ? 'checked:border-[5px] checked:border-success' : 'checked:border-[5px] checked:border-primary',
        )}
      />
      <span>{label}</span>
    </label>
  );
}
