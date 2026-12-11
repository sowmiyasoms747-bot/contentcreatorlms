import { zodResolver } from '@hookform/resolvers/zod';
import { ImageIcon, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ChipToggleGroup } from '@/components/forms/ChipToggleGroup';
import { FileUpload } from '@/components/forms/FileUpload';
import { FormField, LockedField } from '@/components/forms/FormField';
import { permissionReason } from '@/components/common/PermissionGate';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { allocationService } from '@/modules/allocation/service';
import { mediaService } from '@/modules/media/service';
import { ApiError } from '@/services/http';
import { formatSize } from '@/utils/format';
import { courseService } from './service';

const schema = z.object({
  classNo: z.number({ required_error: 'Choose a class.' }).min(1, 'Choose a class.'),
  syllabusChapterId: z.string().min(1, 'Choose a chapter from the syllabus.'),
  title: z.string().trim().min(3, 'Enter a title of at least 3 characters.').max(80, 'Keep the title under 80 characters.'),
  description: z.string().max(300, 'Keep it under 300 characters.'),
});
type Values = z.infer<typeof schema>;

export function NewCourseModal({ onClose }: { onClose: () => void }) {
  const me = useCreator();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const cur = useQuery(() => allocationService.curriculum(), []);
  const courses = useQuery(() => courseService.list(), []);
  const [cover, setCover] = useState<File | null>(null);
  const preClass = Number(params.get('class'));
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      classNo: me.classes.includes(preClass) ? preClass : 0,
      syllabusChapterId: params.get('chapter') ?? '',
      title: '',
      description: '',
    },
  });
  const classNo = watch('classNo');
  const chapters = useMemo(() => (cur.data?.chapters ?? []).filter((c) => c.classNo === classNo), [cur.data, classNo]);
  const chapterId = watch('syllabusChapterId');
  useEffect(() => {
    if (chapterId && cur.data && !chapters.some((c) => c.id === chapterId)) setValue('syllabusChapterId', '');
  }, [chapters, chapterId, cur.data, setValue]);

  const maxClass = Math.max(8, ...me.classes) ;
  const minClass = Math.min(1, ...me.classes);
  const outside = Array.from({ length: maxClass - minClass + 1 }, (_, i) => i + minClass).filter((n) => !me.classes.includes(n));
  const outsideHint = outside.length ? `Class${outside.length > 1 ? 'es' : ''} ${outside.length > 2 ? `${outside[0]}–${outside[outside.length - 1]}` : outside.join(', ')} ${outside.length > 1 ? 'are' : 'is'} outside your allocation.` : undefined;

  const submit = handleSubmit(async (v) => {
    const dup = (courses.data ?? []).some((c) => c.classNo === v.classNo && c.title.trim().toLowerCase() === v.title.trim().toLowerCase());
    if (dup) {
      setError('title', { message: `You already have a Class ${v.classNo} course with this title.` });
      return;
    }
    try {
      let coverImage: string | undefined;
      if (cover && me.permissions.uploadMedia) {
        const [m] = await mediaService.upload([{ name: cover.name, type: 'image', sizeMb: cover.size / 1048576 }]);
        coverImage = m?.id;
      }
      const c = await courseService.create({ ...v, coverImage });
      toast.success(`Created ${c.title} (Draft v0)`);
      onClose();
      navigate(`/courses/${c.id}/build`);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not create the course.';
      if (/title/i.test(msg)) setError('title', { message: msg });
      else toast.error(msg);
    }
  });

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title="New course"
      description="Board and subject come from your allocation and cannot be changed here."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={isSubmitting}>
            Create and open builder
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <LockedField label="Board" value={me.board} />
          <LockedField label="Subject" value={me.subject} />
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">
            Class <span className="text-error">*</span>
          </p>
          <Controller
            control={control}
            name="classNo"
            render={({ field }) => (
              <ChipToggleGroup
                ariaLabel="Class"
                value={field.value ? [field.value] : []}
                onChange={(v) => field.onChange(v[0] ?? 0)}
                options={Array.from({ length: maxClass - minClass + 1 }, (_, i) => i + minClass).map((n) => ({
                  value: n,
                  label: String(n),
                  disabledReason: me.classes.includes(n) ? undefined : 'Outside your allocation',
                }))}
              />
            )}
          />
          {errors.classNo ? (
            <p className="mt-1.5 text-xs font-medium text-error" role="alert">
              {errors.classNo.message}
            </p>
          ) : (
            outsideHint && <p className="mt-1.5 text-xs text-muted">{outsideHint}</p>
          )}
        </div>
        <FormField label="Chapter from syllabus" required error={errors.syllabusChapterId?.message} hint={!classNo ? 'Choose a class first.' : `${cur.data?.syllabusVersion ?? ''} approved syllabus`}>
          <Select
            {...register('syllabusChapterId')}
            disabled={!classNo || cur.loading}
            options={[{ value: '', label: classNo ? 'Choose a chapter' : 'Choose a class first' }, ...chapters.map((c) => ({ value: c.id, label: `${c.number}. ${c.title}` }))]}
          />
        </FormField>
        <FormField label="Course title" required error={errors.title?.message} hint="Must be unique within the class.">
          <Input {...register('title')} placeholder="e.g. Fractions: Visual Models" />
        </FormField>
        <FormField label="Short description" error={errors.description?.message}>
          <Textarea {...register('description')} placeholder="What will learners be able to do?" />
        </FormField>
        <div>
          <p className="mb-2 text-sm font-semibold">Cover image</p>
          {cover ? (
            <div className="flex items-center gap-3 rounded-ctl border border-line px-3 py-2">
              <ImageIcon className="size-5 text-primary" aria-hidden />
              <span className="flex-1 truncate text-sm">
                {cover.name} · {formatSize(cover.size / 1048576)} · upload simulated
              </span>
              <Button size="icon-sm" variant="subtle" aria-label="Remove cover image" onClick={() => setCover(null)}>
                <X />
              </Button>
            </div>
          ) : (
            <FileUpload
              compact
              accept="image/*"
              allowed={['image']}
              maxMb={10}
              title="Drop an image or browse (simulated)"
              onFiles={(f) => setCover(f[0] ?? null)}
              disabledReason={me.permissions.uploadMedia ? null : permissionReason('uploadMedia')}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
