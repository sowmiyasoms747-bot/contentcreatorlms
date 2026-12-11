import { useState } from 'react';
import { Drawer } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { StatusChip } from '@/components/ui/status-chip';
import { SearchInput } from '@/components/forms/SearchInput';
import { EmptyState } from '@/components/common/States';
import type { MediaType } from '@/types';
import type { MediaWithUsage } from '@/types/api';
import { formatSize } from '@/utils/format';
import { MEDIA_TYPE_LABEL } from '@/utils/files';

export function MediaPicker({
  open,
  onOpenChange,
  media,
  types,
  exclude = [],
  onPick,
  multiple,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  media: MediaWithUsage[];
  types: MediaType[];
  exclude?: string[];
  onPick: (items: MediaWithUsage[]) => void;
  multiple?: boolean;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const list = media.filter((m) => types.includes(m.type) && !exclude.includes(m.id) && m.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) setSel([]);
        onOpenChange(o);
      }}
      title="Choose from Media Library"
      description={`Showing ${types.map((t) => MEDIA_TYPE_LABEL[t]).join(', ')} files`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={sel.length === 0}
            onClick={() => {
              onPick(media.filter((m) => sel.includes(m.id)));
              setSel([]);
              onOpenChange(false);
            }}
          >
            Add {sel.length || ''} file{sel.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <SearchInput label="Search media" value={q} onChange={setQ} className="mb-3" />
      {list.length === 0 ? (
        <EmptyState title="No matching files" description="Upload files in the Media Library first." />
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line">
          {list.map((m) => {
            const on = sel.includes(m.id);
            return (
              <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                <Checkbox
                  aria-label={`Select ${m.name}`}
                  checked={on}
                  onCheckedChange={(v) => setSel(multiple ? (v ? [...sel, m.id] : sel.filter((x) => x !== m.id)) : v ? [m.id] : [])}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{m.name}</span>
                  <span className="block text-xs text-muted">
                    {MEDIA_TYPE_LABEL[m.type]} · {formatSize(m.sizeMb)}
                    {m.duration ? ` · ${m.duration}` : ''}
                  </span>
                </span>
                <StatusChip status={m.status} size="sm" />
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
