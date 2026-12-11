import { cn } from '@/utils/cn';
import { Tooltip } from '@/components/ui/tooltip';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
  disabledReason?: string;
}

/** Single or multi select chips. Disabled options stay visible with their reason (never silently removed). */
export function ChipToggleGroup<T extends string | number>({
  options,
  value,
  onChange,
  multiple,
  ariaLabel,
  className,
}: {
  options: ChipOption<T>[];
  value: T[];
  onChange: (v: T[]) => void;
  multiple?: boolean;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role={multiple ? 'group' : 'radiogroup'} aria-label={ariaLabel} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const on = value.includes(o.value);
        const chip = (
          <button
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={on}
            aria-disabled={o.disabledReason ? true : undefined}
            onClick={() => {
              if (o.disabledReason) return;
              if (multiple) onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]);
              else onChange([o.value]);
            }}
            className={cn(
              'min-h-9 min-w-9 rounded-full border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              on ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:border-primary/60',
              o.disabledReason && 'cursor-not-allowed border-dashed bg-neutral-soft text-[#8D98AE] hover:border-line',
            )}
          >
            {o.label}
            {o.disabledReason && <span className="sr-only"> ({o.disabledReason})</span>}
          </button>
        );
        return o.disabledReason ? (
          <Tooltip key={String(o.value)} content={o.disabledReason}>
            {chip}
          </Tooltip>
        ) : (
          <span key={String(o.value)}>{chip}</span>
        );
      })}
    </div>
  );
}
