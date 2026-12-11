import { UploadCloud } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import type { MediaType } from '@/types';
import { MAX_UPLOAD_MB, MEDIA_TYPE_LABEL, validateFile } from '@/utils/files';
import { cn } from '@/utils/cn';

/**
 * Drag-and-drop picker with type and size checks. Files never leave the browser:
 * callers receive the valid File objects and decide what to simulate.
 */
export function FileUpload({
  accept,
  allowed,
  maxMb = MAX_UPLOAD_MB,
  multiple,
  onFiles,
  disabledReason,
  title = 'Drop files here or browse',
  compact,
  className,
}: {
  accept: string;
  allowed: MediaType[];
  maxMb?: number;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  disabledReason?: string | null;
  title?: string;
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const handle = (list: FileList | null) => {
    if (!list || disabledReason) return;
    const files = Array.from(list);
    const errs: string[] = [];
    const ok: File[] = [];
    for (const f of files) {
      const err = validateFile(f, allowed, maxMb);
      if (err) errs.push(err);
      else ok.push(f);
    }
    setErrors(errs);
    if (ok.length) onFiles(multiple ? ok : ok.slice(0, 1));
    if (input.current) input.current.value = '';
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    handle(e.dataTransfer.files);
  };
  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabledReason) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center rounded-card border-2 border-dashed text-center transition-colors duration-150',
          compact ? 'gap-1 px-4 py-4' : 'gap-2 px-6 py-8',
          over ? 'border-primary bg-primary-soft' : 'border-[#C9D3E6] bg-[#FAFBFE]',
          disabledReason && 'opacity-60',
        )}
      >
        <UploadCloud className={cn('text-primary', compact ? 'size-5' : 'size-7')} aria-hidden />
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="text-xs text-muted">
          {allowed.map((a) => MEDIA_TYPE_LABEL[a]).join(', ')} · max {maxMb} MB · upload simulated
        </p>
        <label
          htmlFor={id}
          className={cn(
            'mt-1 inline-flex h-9 cursor-pointer items-center rounded-ctl border border-line bg-surface px-3 text-sm font-semibold text-primary hover:bg-primary-soft focus-within:ring-2 focus-within:ring-primary',
            disabledReason && 'cursor-not-allowed',
          )}
        >
          Browse files
          <input
            ref={input}
            id={id}
            type="file"
            className="sr-only"
            accept={accept}
            multiple={multiple}
            disabled={!!disabledReason}
            onChange={(e) => handle(e.target.files)}
          />
        </label>
        {disabledReason && <p className="text-xs font-medium text-neutral">{disabledReason}</p>}
      </div>
      {errors.length > 0 && (
        <ul className="mt-2 space-y-1" role="alert">
          {errors.map((e) => (
            <li key={e} className="text-xs font-medium text-error">
              {e}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
