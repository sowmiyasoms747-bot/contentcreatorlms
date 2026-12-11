import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Eye, EyeOff, Laptop, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Avatar } from '@/components/common/Avatar';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/States';
import { FormField, LockedField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
import { Input, Select, Textarea } from '@/components/ui/input';
import { SkeletonRows } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { authService } from '@/modules/auth/service';
import { passwordRules } from '@/utils/password';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import { useSession } from '@/store/session';
import type { Preferences } from '@/types';
import { PERMISSION_LABELS, type PermissionKey } from '@/types';
import { classRange, formatDate, formatTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { settingsService } from './service';

const SECTIONS = [
  { id: 'profile', label: 'Profile' },
  { id: 'security', label: 'Password & security' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'editor', label: 'Editor preferences' },
  { id: 'activity', label: 'Activity log' },
  { id: 'demo', label: 'Demo data' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

export default function SettingsPage() {
  const { section } = useParams();
  const current = SECTIONS.find((s) => s.id === section);
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Settings', to: '/settings/profile' }, { label: current?.label ?? 'Profile' }]);
  if (!current) return <Navigate to="/settings/profile" replace />;
  const id: SectionId = current.id;
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile, security and preferences. Allocation and permissions are managed by Super Admin." />
      <div className="grid items-start gap-5 md:grid-cols-[220px_1fr]">
        <nav aria-label="Settings sections" className="md:sticky md:top-[88px]">
          <ul className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:pb-0">
            {SECTIONS.map((s) => (
              <li key={s.id} className="shrink-0">
                <NavLink
                  to={`/settings/${s.id}`}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[40px] items-center rounded-ctl px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isActive ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-surface',
                    )
                  }
                >
                  {s.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-4">
          {id === 'profile' && <ProfileSection />}
          {id === 'security' && <SecuritySection />}
          {id === 'notifications' && <PreferencesSection kind="notifications" />}
          {id === 'editor' && <PreferencesSection kind="editor" />}
          {id === 'activity' && <ActivitySection />}
          {id === 'demo' && <DemoSection />}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ profile
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(60, 'Keep it under 60 characters.'),
  displayName: z.string().trim().min(2, 'Enter a display name.').max(30, 'Keep it under 30 characters.'),
  mobile: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/, 'Enter a 10-digit Indian mobile number, e.g. +91 98765 43210.'),
  bio: z.string().max(280, 'Keep your bio under 280 characters.'),
});
type ProfileForm = z.infer<typeof profileSchema>;

function ProfileSection() {
  const me = useCreator();
  const setCreator = useSession((s) => s.setCreator);
  const [photo, setPhoto] = useState<string | undefined>(me.photo);
  const [photoError, setPhotoError] = useState<string>();
  const form = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: { name: me.name, displayName: me.displayName, mobile: me.mobile, bio: me.bio } });
  const err = form.formState.errors;
  const dirty = form.formState.isDirty || photo !== me.photo;
  const bio = form.watch('bio') ?? '';

  const submit = form.handleSubmit(async (v) => {
    try {
      const res = await settingsService.updateProfile({ ...v, photo: photo ?? '' });
      setCreator(res);
      form.reset(v);
      toast.success('Profile saved');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save your profile.');
    }
  });

  const pickPhoto = (f: File | undefined) => {
    setPhotoError(undefined);
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setPhotoError('Use a PNG, JPG or WebP image.');
    if (f.size > 1024 * 1024) return setPhotoError('Photos must be under 1 MB.');
    const r = new FileReader();
    r.onload = () => setPhoto(String(r.result));
    r.readAsDataURL(f);
  };

  return (
    <>
      <Card>
        <CardHeader title="Profile" subtitle="Shown to reviewers and on your courses." />
        <form onSubmit={submit} noValidate className="space-y-4 px-5 pb-5 pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={me.name} photo={photo} size="lg" />
            <div className="text-sm">
              <label htmlFor="photo-input" className="inline-flex min-h-[40px] cursor-pointer items-center rounded-ctl border border-line bg-surface px-3 font-semibold text-primary hover:bg-primary-soft focus-within:ring-2 focus-within:ring-primary">
                Change photo
                <input id="photo-input" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
              </label>
              {photo && (
                <Button type="button" variant="ghost" size="sm" className="ml-2" onClick={() => setPhoto(undefined)}>
                  Remove
                </Button>
              )}
              <p className="mt-1 text-xs text-muted">PNG, JPG or WebP, under 1 MB. Stored only in this browser.</p>
              {photoError && (
                <p role="alert" className="mt-1 text-xs font-medium text-error">
                  {photoError}
                </p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Full name" required error={err.name?.message} htmlFor="pf-name">
              <Input id="pf-name" {...form.register('name')} aria-invalid={!!err.name} />
            </FormField>
            <FormField label="Display name" required error={err.displayName?.message} htmlFor="pf-display" hint="How you are greeted in the portal.">
              <Input id="pf-display" {...form.register('displayName')} aria-invalid={!!err.displayName} />
            </FormField>
            <LockedField label="Email" value={me.email} />
            <FormField label="Mobile" required error={err.mobile?.message} htmlFor="pf-mobile">
              <Input id="pf-mobile" type="tel" inputMode="tel" {...form.register('mobile')} aria-invalid={!!err.mobile} />
            </FormField>
          </div>
          <FormField label="Short bio" error={err.bio?.message} htmlFor="pf-bio" hint={`${bio.length}/280`}>
            <Textarea id="pf-bio" rows={3} {...form.register('bio')} aria-invalid={!!err.bio} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty}
              onClick={() => {
                form.reset();
                setPhoto(me.photo);
              }}
            >
              Discard
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting} disabledReason={dirty ? null : 'No changes to save.'}>
              Save profile
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Allocation & permissions" subtitle={`Set by ${me.allocatedBy}. Request a change from the Allocation page.`} />
        <div className="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <LockedField label="User ID" value={me.id} />
          <LockedField label="Board" value={me.board} />
          <LockedField label="Subject" value={me.subject} />
          <LockedField label="Classes" value={classRange(me.classes)} />
          <LockedField label="Syllabus version" value={me.syllabusVersion} />
          <div>
            <p className="mb-1.5 text-sm font-semibold">Permissions</p>
            <ul className="flex flex-wrap gap-1.5">
              {(Object.keys(PERMISSION_LABELS) as PermissionKey[]).map((k) => (
                <li key={k}>
                  <StatusChip tone={me.permissions[k] ? 'success' : 'neutral'} size="sm">
                    {me.permissions[k] ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
                    {PERMISSION_LABELS[k]}
                    <span className="sr-only">{me.permissions[k] ? ' granted' : ' not granted'}</span>
                  </StatusChip>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </>
  );
}

// ----------------------------------------------------------------- security
const pwSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    next: z.string().refine((v) => passwordRules(v).every((r) => r.ok), 'The new password does not meet the rules below.'),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ['confirm'], message: 'The passwords do not match.' })
  .refine((v) => v.next !== v.current, { path: ['next'], message: 'Choose a password different from the current one.' });
type PwForm = z.infer<typeof pwSchema>;

function SecuritySection() {
  const form = useForm<PwForm>({ resolver: zodResolver(pwSchema), defaultValues: { current: '', next: '', confirm: '' } });
  const [show, setShow] = useState(false);
  const err = form.formState.errors;
  const next = form.watch('next') ?? '';
  const prefs = useQuery(() => settingsService.preferences(), []);
  const sessions = useQuery(() => settingsService.sessions(), []);
  const [endId, setEndId] = useState<string | null>(null);

  const submit = form.handleSubmit(async (v) => {
    try {
      await authService.changePassword(v.current, v.next);
      form.reset();
      toast.success('Password changed (demo account only)');
    } catch (e) {
      if (e instanceof ApiError && /current/i.test(e.message)) form.setError('current', { message: e.message });
      else toast.error(e instanceof ApiError ? e.message : 'Could not change the password.');
    }
  });

  const type = show ? 'text' : 'password';
  return (
    <>
      <Card>
        <CardHeader title="Change password" />
        <form onSubmit={submit} noValidate className="max-w-md space-y-4 px-5 pb-5 pt-4">
          <FormField label="Current password" required error={err.current?.message} htmlFor="pw-current">
            <Input id="pw-current" type={type} autoComplete="current-password" {...form.register('current')} aria-invalid={!!err.current} />
          </FormField>
          <FormField label="New password" required error={err.next?.message} htmlFor="pw-next">
            <Input id="pw-next" type={type} autoComplete="new-password" {...form.register('next')} aria-invalid={!!err.next} aria-describedby="pw-rules" />
          </FormField>
          <ul id="pw-rules" className="space-y-1 text-sm" aria-live="polite">
            {passwordRules(next).map((r) => (
              <li key={r.id} className={cn('flex items-center gap-1.5', r.ok ? 'text-success' : 'text-muted')}>
                {r.ok ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                {r.label}
                <span className="sr-only">{r.ok ? ' (met)' : ' (not met)'}</span>
              </li>
            ))}
          </ul>
          <FormField label="Confirm new password" required error={err.confirm?.message} htmlFor="pw-confirm">
            <Input id="pw-confirm" type={type} autoComplete="new-password" {...form.register('confirm')} aria-invalid={!!err.confirm} />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShow((s) => !s)} aria-pressed={show}>
              {show ? <EyeOff /> : <Eye />} {show ? 'Hide passwords' : 'Show passwords'}
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              Change password
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Two-step verification" subtitle="Simulated in this demo: no codes are sent." />
        <div className="px-5 pb-5 pt-4">
          {prefs.data ? (
            <Switch
              label="Ask for a one-time code when I sign in on a new device"
              checked={prefs.data.twoStep}
              onCheckedChange={async (v) => {
                await settingsService.updatePreferences({ twoStep: v });
                toast.success(v ? 'Two-step verification on (simulated)' : 'Two-step verification off');
              }}
            />
          ) : (
            <SkeletonRows rows={1} />
          )}
        </div>
      </Card>
      <Card>
        <CardHeader title="Signed-in devices" subtitle="Sample sessions for the demo." />
        {sessions.error && !sessions.data ? (
          <ErrorState message={sessions.error.message} onRetry={sessions.refetch} />
        ) : !sessions.data ? (
          <SkeletonRows rows={3} className="px-5 pb-5" />
        ) : (
          <ul className="divide-y divide-line border-t border-line mt-4">
            {sessions.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Laptop className="size-5 text-muted" aria-hidden />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{s.device}</span>
                  <span className="text-xs text-muted">
                    {s.location} · {s.current ? 'Active now' : `Last active ${relativeTime(s.lastActive)}`}
                  </span>
                </span>
                {s.current ? (
                  <StatusChip tone="success" size="sm">
                    This device
                  </StatusChip>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setEndId(s.id)}>
                    Sign out
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ConfirmDialog
        open={!!endId}
        onOpenChange={(o) => !o && setEndId(null)}
        title="Sign out this device?"
        confirmLabel="Sign out device"
        description={
          <>
            <strong>{sessions.data?.find((s) => s.id === endId)?.device}</strong> will be signed out (simulated).
          </>
        }
        onConfirm={async () => {
          await settingsService.endSession(endId!);
          toast.success('Device signed out (simulated)');
        }}
      />
    </>
  );
}

// -------------------------------------------------------------- preferences
function PreferencesSection({ kind }: { kind: 'notifications' | 'editor' }) {
  const q = useQuery(() => settingsService.preferences(), []);
  const [draft, setDraft] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data && !draft) setDraft(q.data);
  }, [q.data, draft]);
  if (q.error && !q.data) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  if (!draft || !q.data) return <SkeletonRows rows={4} />;
  const dirty = JSON.stringify(draft[kind]) !== JSON.stringify(q.data[kind]);
  const save = async () => {
    setBusy(true);
    try {
      const res = await settingsService.updatePreferences({ [kind]: draft[kind] });
      setDraft(res);
      toast.success('Preferences saved');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };
  const n = draft.notifications;
  const ed = draft.editor;
  return (
    <Card>
      <CardHeader title={kind === 'notifications' ? 'Notifications' : 'Editor preferences'} subtitle={kind === 'notifications' ? 'In-app notifications. Email is simulated in this demo.' : 'Applies to the course builder.'} />
      <div className="space-y-4 px-5 pb-5 pt-4">
        {kind === 'notifications' ? (
          <>
            <Switch label="Review decisions and reviewer comments" checked={n.reviews} onCheckedChange={(v) => setDraft({ ...draft, notifications: { ...n, reviews: v } })} />
            <Switch label="Announcements from ALS" checked={n.announcements} onCheckedChange={(v) => setDraft({ ...draft, notifications: { ...n, announcements: v } })} />
            <Switch label="Account and system messages" checked={n.system} onCheckedChange={(v) => setDraft({ ...draft, notifications: { ...n, system: v } })} />
            <Switch label="Weekly email digest (simulated, nothing is sent)" checked={n.emailDigest} onCheckedChange={(v) => setDraft({ ...draft, notifications: { ...n, emailDigest: v } })} />
          </>
        ) : (
          <div className="grid max-w-lg gap-4">
            <FormField label="Autosave after I stop typing" htmlFor="pref-autosave">
              <Select id="pref-autosave" value={String(ed.autosaveSeconds)} onChange={(e) => setDraft({ ...draft, editor: { ...ed, autosaveSeconds: Number(e.target.value) } })} options={[1, 2, 5, 10].map((s) => ({ value: String(s), label: `${s} second${s > 1 ? 's' : ''}` }))} />
            </FormField>
            <FormField label="Default lesson time" htmlFor="pref-minutes" hint="Used for new lessons.">
              <Select id="pref-minutes" value={String(ed.defaultLessonMinutes)} onChange={(e) => setDraft({ ...draft, editor: { ...ed, defaultLessonMinutes: Number(e.target.value) } })} options={[3, 5, 8, 10, 15].map((m) => ({ value: String(m), label: `${m} minutes` }))} />
            </FormField>
            <FormField label="Spell-check language" htmlFor="pref-lang">
              <Select
                id="pref-lang"
                value={ed.spellcheckLang}
                onChange={(e) => setDraft({ ...draft, editor: { ...ed, spellcheckLang: e.target.value as Preferences['editor']['spellcheckLang'] } })}
                options={[
                  { value: 'en-IN', label: 'English (India)' },
                  { value: 'en-GB', label: 'English (UK)' },
                  { value: 'en-US', label: 'English (US)' },
                  { value: 'ta-IN', label: 'Tamil' },
                ]}
              />
            </FormField>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(q.data!)}>
            Discard
          </Button>
          <Button loading={busy} disabledReason={dirty ? null : 'No changes to save.'} onClick={save}>
            Save preferences
          </Button>
        </div>
      </div>
    </Card>
  );
}

// ----------------------------------------------------------------- activity
function ActivitySection() {
  const q = useQuery(() => settingsService.activity(), []);
  const list = [...(q.data ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
  return (
    <Card>
      <CardHeader title="Activity log" subtitle="Your last 50 actions in the portal." />
      {q.error && !q.data ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !q.data ? (
        <SkeletonRows rows={5} className="px-5 pb-5" />
      ) : list.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted">No activity yet.</p>
      ) : (
        <ol className="divide-y divide-line border-t border-line mt-4">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-2.5 text-sm">
              <span className="w-[150px] shrink-0 text-xs text-muted">
                {formatDate(a.at)} · {formatTime(a.at)}
              </span>
              <span className="font-semibold">{a.action}</span>
              <span className="min-w-0 text-muted">{a.target}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// --------------------------------------------------------------------- demo
function DemoSection() {
  const [open, setOpen] = useState(false);
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  return (
    <Card>
      <CardHeader title="Demo data" subtitle="Everything in this portal is mock data saved in your browser (localStorage)." />
      <div className="space-y-3 px-5 pb-5 pt-4 text-sm">
        <p>Resetting restores every course, question, media file and notification to the starting sample data for all demo accounts. Your changes are lost, and you are signed out.</p>
        <Button variant="destructive-outline" onClick={() => setOpen(true)}>
          <RotateCcw /> Reset demo data
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive
        title="Reset all demo data?"
        confirmLabel="Reset demo data"
        description="All demo courses, quizzes, games, questions, media, reviews and settings in this browser go back to the sample data. This cannot be undone."
        onConfirm={async () => {
          await settingsService.resetDemo();
          signOut();
          toast.success('Demo data reset. Sign in again.');
          navigate('/login', { replace: true });
        }}
      />
    </Card>
  );
}
