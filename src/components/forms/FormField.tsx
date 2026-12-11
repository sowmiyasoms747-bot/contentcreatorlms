import { Lock } from 'lucide-react';
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

/** Label + control + hint + error. Wires id, aria-describedby and aria-invalid onto the single child control. */
/**
 * When the control is wrapped (e.g. an input with a Show button), pass `htmlFor` and put that id on the input yourself;
 * use `describedById(htmlFor)` for its aria-describedby.
 */
export function FormField({ label, hint, error, required, children, className, labelAction, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: string; required?: boolean; children: ReactNode; className?: string; labelAction?: ReactNode; htmlFor?: string }) {
  const autoId = useId();
  const id = htmlFor ?? autoId;
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;
  const control = !htmlFor && isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id: (children.props as { id?: string }).id ?? id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
        'aria-required': required || undefined,
      })
    : children;
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor ?? ((isValidElement(children) && (children.props as { id?: string }).id) || id)} className="text-sm font-semibold text-ink">
          {label}
          {required && <span className="text-error"> *</span>}
        </label>
        {labelAction}
      </div>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-xs font-medium text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function LockedField({ label, value, note = 'Set by Super Admin', className }: { label: string; value: ReactNode; note?: string; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="flex h-10 items-center justify-between gap-2 rounded-ctl border border-line bg-neutral-soft px-3 text-sm text-ink" aria-readonly="true">
        <span className="truncate">{value}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral">
          <Lock className="size-3.5" aria-hidden /> {note}
        </span>
      </div>
    </div>
  );
}

export const describedById = (id: string, hasError: boolean) => (hasError ? `${id}-err` : `${id}-hint`);
