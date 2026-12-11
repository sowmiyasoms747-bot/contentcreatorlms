import { FileArchive, FileText, Film, Image as ImageIcon, Music, Presentation, Trash2, Upload, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FileUpload } from '@/components/forms/FileUpload';
import { FormField } from '@/components/forms/FormField';
import { SearchInput } from '@/components/forms/SearchInput';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Drawer, Modal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ProgressBar } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { MediaType } from '@/types';
import type { MediaWithUsage } from '@/types/api';
import { MEDIA_TYPE_LABEL, mediaTypeOf } from '@/utils/files';
import { formatDate, formatSize, plural } from '@/utils/format';
import { cn } from '@/utils/cn';
import { demoConfig } from '@/config';
import { mediaService } from './service';

/** Storage quota is set by Super Admin; configured in src/config.ts for the demo. */
export const STORAGE_QUOTA_MB = demoConfig.storageQuotaMb;
const ALL_TYPES: MediaType[] = ['video', 'image', 'pdf', 'ppt', 'word', 'scorm', 'audio'];
const ACCEPT = '.mp4,.mov,.webm,.png,.jpg,.jpeg,.svg,.gif,.webp,.pdf,.ppt,.pptx,.doc,.docx,.zip,.mp3,.wav,.m4a';

const TYPE_STYLE: Record<MediaType, { Icon: LucideIcon; bg: string; fg: string }> = {
  video: { Icon: Film, bg: '#FFF1E0', fg: '#B25E00' },
  image: { Icon: ImageIcon, bg: '#E5F6EE', fg: '#0F7B4F' },
  pdf: { Icon: FileText, bg: '#FDECEC', fg: '#C0262D' },
  ppt: { Icon: Presentation, bg: '#FFF3DC', fg: '#8A5300' },
  word: { Icon: FileText, bg: '#E9F0FF', fg: '#1650D8' },
  scorm: { Icon: FileArchive, bg: '#EFEAFB', fg: '#5B3DB8' },
  audio: { Icon: Music, bg: '#EEF1F6', fg: '#4A5874' },
};

export function MediaTile({ type, className }: { type: MediaType; className?: string }) {
  const s = TYPE_STYLE[type];
  return (
    <div className={cn('flex items-center justify-center', className)} style={{ background: s.bg }} aria-hidden>
      <s.Icon className="size-9" style={{ color: s.fg }} strokeWidth={1.6} />
    </div>
  );
}

const meta = (m: MediaWithUsage) => [MEDIA_TYPE_LABEL[m.type], formatSize(m.sizeMb), m.duration, m.pages ? plural(m.pages, 'page') : undefined].filter(Boolean).join(' · ');

export default function MediaPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Media Library' }]);
  const me = useCreator();
  const canUpload = me.permissions.uploadMedia;
  const media = useQuery(() => mediaService.list(), []);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useUrlParam('q', '', { replace: true });
  const [type, setType] = useUrlParam('type', 'all');
  const openId = params.get('open');
  const uploadOpen = params.get('upload') === '1';
  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const all = media.data ?? [];
  const term = q.trim().toLowerCase();
  const list = all.filter((m) => (type === 'all' || m.type === type) && (!term || m.name.toLowerCase().includes(term) || m.id.toLowerCase() === term));
  const usedMb = all.reduce((n, m) => n + m.sizeMb, 0);
  const open = all.find((m) => m.id === openId) ?? null;

  return (
    <>
      <PageHeader
        title="Media Library"
        subtitle="Videos, images, documents and SCORM packages you can reuse across lessons."
        actions={
          <Button disabledReason={canUpload ? null : permissionReason('uploadMedia')} onClick={() => setParam('upload', '1')}>
            <Upload /> Upload files
          </Button>
        }
      />
      <PermissionBanner permission="uploadMedia" />
      <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_300px]">
        <Card className="flex flex-col gap-3 p-3">
          <SearchInput label="Search media" placeholder="Search by file name" value={q} onChange={setQ} />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
            {(['all', ...ALL_TYPES] as const).map((t) => {
              const n = t === 'all' ? all.length : all.filter((m) => m.type === t).length;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={type === t}
                  onClick={() => setType(t)}
                  className={cn(
                    'min-h-[34px] rounded-full border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    type === t ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:bg-bg',
                  )}
                >
                  {t === 'all' ? 'All' : MEDIA_TYPE_LABEL[t]} <span className={type === t ? 'text-white/80' : 'text-muted'}>{n}</span>
                </button>
              );
            })}
          </div>
        </Card>
        <Card className="p-4">
          <p className="text-sm font-semibold">Storage used</p>
          <p className="mt-1 font-heading text-[22px] font-semibold">
            {formatSize(usedMb)} <span className="text-sm font-normal text-muted">of {formatSize(STORAGE_QUOTA_MB)}</span>
          </p>
          <ProgressBar value={Math.round((usedMb / STORAGE_QUOTA_MB) * 100)} className="mt-2" label="Storage used" />
          <p className="mt-1.5 text-xs text-muted">Quota set by Super Admin.</p>
        </Card>
      </div>

      {media.error && !media.data ? (
        <ErrorState message={media.error.message} onRetry={media.refetch} />
      ) : media.loading && !media.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[210px] rounded-card" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Card>
          {all.length === 0 ? (
            <EmptyState title="No media yet" description="Upload videos, images and documents to reuse them in lessons." action={canUpload ? <Button onClick={() => setParam('upload', '1')}>Upload files</Button> : undefined} />
          ) : (
            <EmptyState title="No files match" description="Try another type or search." />
          )}
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setParam('open', m.id)}
                className="group block w-full overflow-hidden rounded-card border border-line bg-surface text-left shadow-card transition-shadow hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={`${m.name}, ${meta(m)}, ${m.status}`}
              >
                <MediaTile type={m.type} className="h-[104px]" />
                <div className="p-3">
                  <p className="truncate text-sm font-semibold" title={m.name}>
                    {m.name}
                  </p>
                  <p className="text-xs text-muted">{meta(m)}</p>
                  {m.status === 'Uploading' ? (
                    <ProgressBar value={m.progress ?? 0} className="mt-2" label={`Uploading ${m.name}`} />
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusChip status={m.status} size="sm" />
                      {m.usage.length ? (
                        <StatusChip tone="info" size="sm">
                          Used in {plural(m.usage.length, 'lesson')}
                        </StatusChip>
                      ) : (
                        <StatusChip tone="neutral" size="sm">
                          Not used
                        </StatusChip>
                      )}
                      {m.type === 'image' && !m.altText && (
                        <StatusChip tone="warning" size="sm">
                          No alt text
                        </StatusChip>
                      )}
                    </div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <UploadModal open={uploadOpen} onOpenChange={(o) => setParam('upload', o ? '1' : null)} />
      <MediaDrawer item={open} onClose={() => setParam('open', null)} canUpload={canUpload} />
    </>
  );
}

function UploadModal({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) setFiles([]);
  }, [open]);
  const start = async () => {
    setBusy(true);
    try {
      await mediaService.upload(files.map((f) => ({ name: f.name, type: mediaTypeOf(f.name)!, sizeMb: Math.max(0.01, Math.round((f.size / 1024 / 1024) * 100) / 100) })));
      toast.success(`Uploading ${plural(files.length, 'file')} (simulated)`);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Upload files"
      description="Simulated upload: the files stay on your computer. Only name, type and size are added to the demo library."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={start} loading={busy} disabledReason={files.length ? null : 'Choose at least one file.'}>
            Upload {files.length ? plural(files.length, 'file') : ''}
          </Button>
        </>
      }
    >
      <FileUpload accept={ACCEPT} allowed={ALL_TYPES} multiple onFiles={(f) => setFiles((cur) => [...cur, ...f.filter((x) => !cur.some((c) => c.name === x.name))])} />
      {files.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-card border border-line">
          {files.map((f) => (
            <li key={f.name} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted">
                {MEDIA_TYPE_LABEL[mediaTypeOf(f.name)!]} · {formatSize(f.size / 1024 / 1024)}
              </span>
              <Button size="icon-sm" variant="subtle" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function MediaDrawer({ item, onClose, canUpload }: { item: MediaWithUsage | null; onClose: () => void; canUpload: boolean }) {
  const [alt, setAlt] = useState('');
  const [savingAlt, setSavingAlt] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const id = item?.id;
  useEffect(() => {
    setAlt(item?.altText ?? '');
    setReplaceOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const live = item?.usage.filter((u) => u.published) ?? [];
  const delReason = !canUpload ? permissionReason('uploadMedia') : live.length ? `Used in a published course (${live[0]!.courseTitle}). Replace it instead.` : null;

  return (
    <>
      <Drawer
        open={!!item}
        onOpenChange={(o) => !o && onClose()}
        title={item?.name ?? 'File'}
        description={item ? `${item.id} · ${meta(item)}` : undefined}
        width="max-w-md"
        footer={
          item && (
            <>
              <Button variant="destructive-outline" disabledReason={delReason} onClick={() => setConfirmDel(true)}>
                <Trash2 /> Delete
              </Button>
              <Button variant="secondary" disabledReason={canUpload ? null : permissionReason('uploadMedia')} onClick={() => setReplaceOpen((o) => !o)}>
                <Upload /> Replace file
              </Button>
            </>
          )
        }
      >
        {item && (
          <div className="space-y-5">
            <div className="overflow-hidden rounded-card border border-line">
              <MediaTile type={item.type} className="h-[150px]" />
              <p className="bg-bg px-3 py-1.5 text-center text-xs text-muted">Preview placeholder: demo files have no real content.</p>
            </div>
            {item.status === 'Flagged' && (
              <p role="alert" className="rounded-ctl bg-error-soft px-3 py-2.5 text-sm text-error">
                Flagged{item.flaggedReason ? `: ${item.flaggedReason}` : ''}. Replace the file to clear the flag.
              </p>
            )}
            {replaceOpen && (
              <FileUpload
                compact
                accept={ACCEPT}
                allowed={[item.type]}
                title={`Choose a new ${MEDIA_TYPE_LABEL[item.type]} file`}
                onFiles={async ([f]) => {
                  try {
                    await mediaService.replace(item.id, { name: f!.name, sizeMb: Math.max(0.01, Math.round((f!.size / 1024 / 1024) * 100) / 100) });
                    toast.success(`Replacing with ${f!.name} (simulated). Lessons using it keep their link.`);
                    setReplaceOpen(false);
                  } catch (e) {
                    toast.error(e instanceof ApiError ? e.message : 'Could not replace.');
                  }
                }}
              />
            )}
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
              <dt className="text-muted">Status</dt>
              <dd>{item.status === 'Uploading' ? <ProgressBar value={item.progress ?? 0} label="Upload progress" /> : <StatusChip status={item.status} size="sm" />}</dd>
              <dt className="text-muted">Type</dt>
              <dd>{MEDIA_TYPE_LABEL[item.type]}</dd>
              <dt className="text-muted">Size</dt>
              <dd>{formatSize(item.sizeMb)}</dd>
              {item.duration && (
                <>
                  <dt className="text-muted">Duration</dt>
                  <dd>{item.duration}</dd>
                </>
              )}
              {item.pages && (
                <>
                  <dt className="text-muted">Pages</dt>
                  <dd>{item.pages}</dd>
                </>
              )}
              <dt className="text-muted">Uploaded</dt>
              <dd>{formatDate(item.uploadedAt)}</dd>
            </dl>
            {item.type === 'image' && (
              <FormField label="Alt text" htmlFor="media-alt" hint="Describe the image for learners who use screen readers. Required before it can be published.">
                <div className="flex gap-2">
                  <Input id="media-alt" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="e.g. A pizza cut into four equal slices" />
                  <Button
                    variant="secondary"
                    loading={savingAlt}
                    disabledReason={alt.trim() === (item.altText ?? '') ? 'No changes to save.' : null}
                    onClick={async () => {
                      setSavingAlt(true);
                      try {
                        await mediaService.setAlt(item.id, alt.trim());
                        toast.success('Alt text saved');
                      } finally {
                        setSavingAlt(false);
                      }
                    }}
                  >
                    Save
                  </Button>
                </div>
              </FormField>
            )}
            <section>
              <h3 className="mb-2 text-sm font-semibold">Where it is used</h3>
              {item.usage.length === 0 ? (
                <p className="text-sm text-muted">Not used in any lesson yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {item.usage.map((u, i) => (
                    <li key={`${u.courseId}-${u.lessonId ?? i}`} className="flex items-center justify-between gap-2 rounded-ctl bg-bg px-3 py-2 text-sm">
                      <Link to={`/courses/${u.courseId}/build${u.lessonId ? `/${u.lessonId}` : ''}`} className="min-w-0 font-medium text-primary hover:underline">
                        <span className="block truncate">{u.lessonTitle}</span>
                        <span className="block truncate text-xs font-normal text-muted">{u.courseTitle}</span>
                      </Link>
                      {u.published && <StatusChip status="Published" size="sm" />}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        destructive
        title="Delete file?"
        confirmLabel="Delete file"
        description={
          <>
            <strong>{item?.name}</strong> will be deleted
            {item?.usage.length ? ` and removed from ${plural(item.usage.length, 'lesson')} (${item.usage.map((u) => u.lessonTitle).join(', ')})` : ''}. This cannot be undone.
          </>
        }
        onConfirm={async () => {
          try {
            await mediaService.remove(item!.id);
            toast.success(`Deleted ${item!.name}`);
            onClose();
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not delete.');
          }
        }}
      />
    </>
  );
}
