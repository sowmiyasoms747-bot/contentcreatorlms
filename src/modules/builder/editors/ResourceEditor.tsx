import { X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { permissionReason } from '@/components/common/PermissionGate';
import { FileUpload } from '@/components/forms/FileUpload';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { StatusChip } from '@/components/ui/status-chip';
import { usePermission } from '@/hooks/useCreator';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { mediaService } from '@/modules/media/service';
import type { Lesson, MediaType, ResourceFile, StudentCan } from '@/types';
import type { MediaWithUsage } from '@/types/api';
import { formatSize } from '@/utils/format';
import { MEDIA_TYPE_LABEL, mediaTypeOf } from '@/utils/files';
import { uid } from '@/utils/ids';
import { MediaPicker } from '../MediaPicker';

const RESOURCE_TYPES: MediaType[] = ['pdf', 'ppt', 'word', 'scorm', 'audio'];

function canOptions(kind: MediaType): StudentCan[] {
  if (kind === 'scorm') return ['Launch package'];
  if (kind === 'audio') return ['Listen', 'Download'];
  return ['View', 'View and download', 'Download'];
}
const defaultCan = (kind: MediaType): StudentCan => (kind === 'scorm' ? 'Launch package' : kind === 'audio' ? 'Listen' : 'View and download');

export function ResourceEditor({ lesson, onChange, readOnly, media }: { lesson: Lesson; onChange: (p: Partial<Lesson>) => void; readOnly: boolean; media: MediaWithUsage[] }) {
  const canUpload = usePermission('uploadMedia');
  const isPhone = useIsPhone();
  const files = lesson.resources ?? [];
  const [pickerOpen, setPickerOpen] = useState(false);
  const [removing, setRemoving] = useState<ResourceFile | null>(null);
  const live = (f: ResourceFile) => {
    const m = f.mediaId ? media.find((x) => x.id === f.mediaId) : undefined;
    return { status: m?.status ?? f.status, progress: m?.progress };
  };
  const setFiles = (next: ResourceFile[]) => onChange({ resources: next });

  const upload = async (list: File[]) => {
    try {
      const created = await mediaService.upload(list.map((f) => ({ name: f.name, type: mediaTypeOf(f.name)!, sizeMb: f.size / 1048576 })));
      setFiles([...files, ...created.map((m) => ({ id: uid('rf'), mediaId: m.id, name: m.name, kind: m.type, sizeMb: m.sizeMb, studentCan: defaultCan(m.type), status: m.status }))]);
      toast.success(`${created.length} file(s) uploading (simulated)`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      {!readOnly && (
        <>
          <FileUpload
            multiple
            accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.mp3,.wav,.m4a"
            allowed={RESOURCE_TYPES}
            onFiles={upload}
            title="Drop files to upload (simulated)"
            disabledReason={canUpload ? null : permissionReason('uploadMedia')}
          />
          <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
            Add from Media Library
          </Button>
        </>
      )}
      {files.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No files yet. A resource lesson needs at least one file.</p>
      ) : isPhone ? (
        <ul className="divide-y divide-line rounded-card border border-line">
          {files.map((f) => {
            const s = live(f);
            return (
              <li key={f.id} className="space-y-2 p-3">
                <div className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block break-all font-semibold">{f.name}</span>
                    <span className="text-xs text-muted">
                      {MEDIA_TYPE_LABEL[f.kind]} · {formatSize(f.sizeMb)}
                    </span>
                  </span>
                  <StatusChip status={s.status} size="sm">{s.status === 'Uploading' ? `Uploading ${s.progress ?? 0}%` : s.status}</StatusChip>
                  {!readOnly && (
                    <Button size="icon-sm" variant="subtle" aria-label={`Remove ${f.name}`} onClick={() => setRemoving(f)}>
                      <X />
                    </Button>
                  )}
                </div>
                <Select aria-label={`What students can do with ${f.name}`} value={f.studentCan} disabled={readOnly} onChange={(e) => setFiles(files.map((x) => (x.id === f.id ? { ...x, studentCan: e.target.value as StudentCan } : x)))} options={canOptions(f.kind).map((o) => ({ value: o, label: o }))} />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[620px] text-left text-sm">
            <caption className="sr-only">Files in this resource lesson</caption>
            <thead>
              <tr className="border-b border-line bg-[#F8FAFD] text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                <th scope="col" className="px-4 py-3">File</th>
                <th scope="col" className="px-4 py-3">Type</th>
                <th scope="col" className="px-4 py-3">Size</th>
                <th scope="col" className="px-4 py-3">Student can</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-2 py-3"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => {
                const s = live(f);
                return (
                  <tr key={f.id} className="border-b border-line last:border-0">
                    <td className="max-w-[220px] break-all px-4 py-3 font-semibold">{f.name}</td>
                    <td className="px-4 py-3">{MEDIA_TYPE_LABEL[f.kind]}{f.kind === 'scorm' ? ' 1.2' : ''}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatSize(f.sizeMb)}</td>
                    <td className="px-4 py-3">
                      <Select
                        aria-label={`What students can do with ${f.name}`}
                        className="w-44"
                        value={f.studentCan}
                        disabled={readOnly}
                        onChange={(e) => setFiles(files.map((x) => (x.id === f.id ? { ...x, studentCan: e.target.value as StudentCan } : x)))}
                        options={canOptions(f.kind).map((o) => ({ value: o, label: o }))}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={s.status} size="sm">{s.status === 'Uploading' ? `Uploading ${s.progress ?? 0}%` : s.status}</StatusChip>
                    </td>
                    <td className="px-2 py-3">
                      {!readOnly && (
                        <Button size="icon-sm" variant="subtle" aria-label={`Remove ${f.name}`} onClick={() => setRemoving(f)}>
                          <X />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        media={media}
        types={RESOURCE_TYPES}
        exclude={files.map((f) => f.mediaId ?? '')}
        multiple
        onPick={(items) => setFiles([...files, ...items.map((m) => ({ id: uid('rf'), mediaId: m.id, name: m.name, kind: m.type, sizeMb: m.sizeMb, studentCan: defaultCan(m.type), status: m.status }))])}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        destructive
        title="Remove file from lesson?"
        confirmLabel="Remove"
        description={
          <>
            <strong>{removing?.name}</strong> will be removed from “{lesson.title}”. It stays in your Media Library.
          </>
        }
        onConfirm={() => {
          setFiles(files.filter((f) => f.id !== removing!.id));
          setRemoving(null);
        }}
      />
    </div>
  );
}
