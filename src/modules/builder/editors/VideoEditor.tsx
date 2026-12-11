import { FileVideo, Pause, Play, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileUpload } from '@/components/forms/FileUpload';
import { FormField } from '@/components/forms/FormField';
import { permissionReason } from '@/components/common/PermissionGate';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { ProgressBar } from '@/components/ui/progress';
import { StatusChip } from '@/components/ui/status-chip';
import { Segmented } from '@/components/ui/tabs';
import { usePermission } from '@/hooks/useCreator';
import { mediaService } from '@/modules/media/service';
import type { Lesson, VideoContent } from '@/types';
import type { MediaWithUsage } from '@/types/api';
import { formatSize } from '@/utils/format';
import { MediaPicker } from '../MediaPicker';

const YT = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{3,}/i;

function toSeconds(d?: string) {
  if (!d) return 0;
  const [m, s] = d.split(':').map(Number);
  return (m || 0) * 60 + (s || 0);
}
function fmt(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

export function VideoEditor({ lesson, onChange, readOnly, media, xp }: { lesson: Lesson; onChange: (p: Partial<Lesson>) => void; readOnly: boolean; media: MediaWithUsage[]; xp: number }) {
  const canUpload = usePermission('uploadMedia');
  const v: VideoContent = lesson.video ?? { source: 'upload', mediaIds: [], completionPercent: 80 };
  const set = (p: Partial<VideoContent>) => onChange({ video: { ...v, ...p } });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [captionErr, setCaptionErr] = useState('');
  const files = v.mediaIds.map((id) => media.find((m) => m.id === id)).filter(Boolean) as MediaWithUsage[];
  const duration = v.duration ?? files.find((f) => f.duration)?.duration;
  const total = toSeconds(duration) || 60;
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => (p + 5 >= total ? (setPlaying(false), total) : p + 5)), 250);
    return () => clearInterval(t);
  }, [playing, total]);
  const ytError = v.source === 'youtube' && v.youtubeUrl && !YT.test(v.youtubeUrl) ? 'Enter a YouTube link like https://www.youtube.com/watch?v=… or https://youtu.be/…' : undefined;

  const upload = async (list: File[]) => {
    try {
      const created = await mediaService.upload(list.map((f) => ({ name: f.name, type: 'video' as const, sizeMb: f.size / 1048576 })));
      set({ source: 'upload', mediaIds: [...v.mediaIds, ...created.map((m) => m.id)] });
      toast.success('Upload started (simulated)');
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-3">
        <div className="relative flex aspect-video flex-col justify-end overflow-hidden rounded-card bg-[#0F1E40] p-3 text-white">
          <button
            type="button"
            onClick={() => (files.length || v.youtubeUrl ? setPlaying((pl) => !pl) : undefined)}
            aria-label={playing ? 'Pause preview' : 'Play preview'}
            disabled={!files.length && !v.youtubeUrl}
            className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
          >
            {playing ? <Pause className="size-6" /> : <Play className="ml-1 size-6" />}
          </button>
          {!files.length && !v.youtubeUrl && <p className="absolute inset-x-0 top-4 text-center text-xs text-white/70">No video yet</p>}
          <div className="flex items-center gap-2 text-xs">
            <span>{fmt(pos)}</span>
            <ProgressBar value={(pos / total) * 100} size="sm" className="bg-white/25 [&>div]:bg-white" label="Playback position" />
            <span>{duration ?? '0:00'}</span>
          </div>
          <span className="absolute right-3 top-3 rounded bg-white/15 px-2 py-0.5 text-[11px]">Preview (simulated player)</span>
        </div>
        {v.source !== 'youtube' && (
          <ul className="space-y-2">
            {files.map((f) => (
              <li key={f.id} className="rounded-card border border-line p-3">
                <div className="flex items-center gap-3">
                  <FileVideo className="size-5 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{f.name}</span>
                    <span className="block text-xs text-muted">
                      {f.status === 'Uploading' ? `Uploading (simulated) · ${f.progress ?? 0}%` : `${formatSize(f.sizeMb)}${f.duration ? ` · ${f.duration}` : ''}`}
                    </span>
                  </span>
                  <StatusChip status={f.status} size="sm" />
                  {!readOnly && (
                    <Button size="icon-sm" variant="subtle" aria-label={`Remove ${f.name} from this lesson`} onClick={() => set({ mediaIds: v.mediaIds.filter((x) => x !== f.id) })}>
                      <X />
                    </Button>
                  )}
                </div>
                {f.status === 'Uploading' && <ProgressBar value={f.progress ?? 0} size="sm" className="mt-2" label={`${f.name} upload progress`} />}
                {f.status === 'Flagged' && <p className="mt-2 text-xs font-medium text-error">{f.flaggedReason ?? 'Flagged in review.'} Replace it in the Media Library or upload a new file.</p>}
              </li>
            ))}
          </ul>
        )}
        {!readOnly && v.source === 'upload' && (
          <FileUpload compact multiple accept="video/*,.mp4,.mov,.webm" allowed={['video']} onFiles={upload} title="Drop a video or browse" disabledReason={canUpload ? null : permissionReason('uploadMedia')} />
        )}
        {!readOnly && v.source === 'library' && (
          <Button variant="secondary" onClick={() => setPickerOpen(true)}>
            Choose video from Media Library
          </Button>
        )}
      </div>
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-semibold">Source</p>
          <Segmented
            ariaLabel="Video source"
            value={v.source}
            onChange={(s) => !readOnly && set({ source: s })}
            items={[
              { value: 'upload', label: 'Upload' },
              { value: 'library', label: 'Media Library' },
              { value: 'youtube', label: 'YouTube link' },
            ]}
          />
        </div>
        {v.source === 'youtube' && (
          <>
            <FormField label="YouTube link" required error={ytError}>
              <Input value={v.youtubeUrl ?? ''} onChange={(e) => set({ youtubeUrl: e.target.value })} readOnly={readOnly} placeholder="https://www.youtube.com/watch?v=…" />
            </FormField>
            <FormField label="Duration (m:ss)">
              <Input value={v.duration ?? ''} onChange={(e) => set({ duration: e.target.value })} readOnly={readOnly} placeholder="4:12" />
            </FormField>
          </>
        )}
        <FormField label="Captions (.vtt)" htmlFor="captions-input" error={captionErr} hint={v.captionsFile ? undefined : 'Required before submitting for review.'}>
          {v.captionsFile ? (
            <div className="flex h-10 items-center justify-between rounded-ctl border border-line px-3 text-sm">
              <span className="truncate">{v.captionsFile} ✓</span>
              {!readOnly && (
                <Button size="icon-sm" variant="subtle" aria-label="Remove captions" onClick={() => set({ captionsFile: undefined })}>
                  <X />
                </Button>
              )}
            </div>
          ) : (
            <label className="flex h-10 cursor-pointer items-center rounded-ctl border border-dashed border-[#C9D3E6] px-3 text-sm font-semibold text-primary hover:bg-primary-soft focus-within:ring-2 focus-within:ring-primary">
              Add captions file (simulated)
              <input
                type="file"
                id="captions-input"
                accept=".vtt,text/vtt"
                className="sr-only"
                disabled={readOnly}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (!f.name.toLowerCase().endsWith('.vtt')) return setCaptionErr('Captions must be a .vtt file.');
                  setCaptionErr('');
                  set({ captionsFile: f.name });
                }}
              />
            </label>
          )}
        </FormField>
        <FormField label="Completion rule" hint={`Earns video XP as set by Super Admin (${xp} XP).`}>
          <Select
            value={String(v.completionPercent)}
            disabled={readOnly}
            onChange={(e) => set({ completionPercent: Number(e.target.value) })}
            options={[
              { value: '50', label: 'Watched 50% of the video' },
              { value: '80', label: 'Watched 80% of the video' },
              { value: '100', label: 'Watched the whole video' },
            ]}
          />
        </FormField>
        <FormField label="Thumbnail">
          <Select
            value={v.thumbnail ?? 'Auto from frame 0:05'}
            disabled={readOnly}
            onChange={(e) => set({ thumbnail: e.target.value })}
            options={['Auto from frame 0:05', 'Frame at 0:42', 'Frame at 1:30', 'Frame at 2:10'].map((x) => ({ value: x, label: x }))}
          />
        </FormField>
      </div>
      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        media={media}
        types={['video']}
        exclude={v.mediaIds}
        multiple
        onPick={(items) => set({ source: 'library', mediaIds: [...v.mediaIds, ...items.map((m) => m.id)], duration: v.duration ?? items[0]?.duration })}
      />
    </div>
  );
}
