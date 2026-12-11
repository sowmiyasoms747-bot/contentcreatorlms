import { zodResolver } from '@hookform/resolvers/zod';
import { passwordRules } from '@/utils/password';
import { AlertCircle, Check, ChevronDown, ChevronRight, Info, Lock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Logo, Mascot } from '@/components/common/brand';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Modal } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { ApiError } from '@/services/http';
import { useSession } from '@/store/session';
import type { PublicCreator } from '@/types';
import { classRange } from '@/utils/format';
import { cn } from '@/utils/cn';
import { authService } from './service';

const ROLES = [
  { value: 'content-creator', label: 'Content Creator' },
  { value: 'super-admin', label: 'Super Admin' },
  { value: 'school-admin', label: 'School Admin' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'student', label: 'Student' },
];

const loginSchema = z.object({
  role: z.string(),
  userId: z.string().trim().min(1, 'Enter your User ID or email.'),
  password: z.string().min(1, 'Enter your password.'),
  remember: z.boolean(),
});
type LoginValues = z.infer<typeof loginSchema>;


export default function LoginPage() {
  const creator = useSession((s) => s.creator);
  const pending = useSession((s) => s.pendingFirstLogin);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  useEffect(() => {
    document.title = 'Sign in · ALS Content Creator';
  }, []);
  if (creator) return <Navigate to={from && from !== '/login' ? from : '/dashboard'} replace />;
  return (
    <div className="flex min-h-screen flex-col bg-bg lg:flex-row">
      {pending ? <FirstPasswordPanel creator={pending} /> : <BrandPanel />}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">{pending ? <FirstPasswordCard creator={pending} /> : <LoginCard />}</main>
    </div>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative flex shrink-0 flex-col justify-center overflow-hidden bg-gradient-to-b from-navy-start to-navy-deep px-6 py-8 text-white sm:px-12 lg:min-h-screen lg:w-[51%] lg:px-16">
      {children}
    </section>
  );
}

function BrandPanel() {
  return (
    <PanelShell>
      <div className="flex items-center gap-6 lg:block">
        <div className="flex size-16 items-center justify-center rounded-card bg-white p-2 lg:mb-10 lg:size-[122px] lg:p-4">
          <Logo className="size-full rounded-none" />
        </div>
        <div className="max-w-md lg:max-w-[370px]">
          <h1 className="font-heading text-2xl font-bold leading-tight sm:text-3xl lg:text-[44px]">One sign-in for every ALS role</h1>
          <p className="mt-3 hidden text-[17px] leading-relaxed text-white/85 sm:block">
            Content Creators build courses, lessons, games and quizzes for the curriculum Super Admin allocates to them.
          </p>
        </div>
      </div>
      <Mascot className="pointer-events-none absolute bottom-[18%] right-[6%] hidden h-[230px] lg:block xl:h-[260px]" alt="" />
    </PanelShell>
  );
}

function FirstPasswordPanel({ creator }: { creator: PublicCreator }) {
  return (
    <PanelShell>
      <div className="mb-6 flex size-16 items-center justify-center rounded-card bg-white p-2 lg:size-[90px] lg:p-3">
        <Logo className="size-full rounded-none" />
      </div>
      <h1 className="font-heading text-2xl font-bold sm:text-3xl lg:text-[40px]">Welcome to ALS, {creator.name.split(' ')[0]}</h1>
      <p className="mt-3 max-w-md text-[16px] leading-relaxed text-white/85">
        Your Super Admin created your Content Creator account. Set your own password to continue.
      </p>
      <div className="mt-6 max-w-md rounded-card bg-white/10 px-5 py-4 text-[15px]">
        <p className="font-semibold">
          {creator.board} · {creator.subject} · {classRange(creator.classes)}
        </p>
        <p className="mt-1 text-white/80">Creator ID {creator.id}</p>
      </div>
    </PanelShell>
  );
}

function LoginCard() {
  const signIn = useSession((s) => s.signIn);
  const setPending = useSession((s) => s.setPending);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [serverError, setServerError] = useState<{ message: string; suspended: boolean } | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [demoOpen, setDemoOpen] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { role: 'content-creator', userId: '', password: '', remember: false } });
  const role = watch('role');
  const remember = watch('remember');
  const otherRole = role !== 'content-creator';

  const onSubmit = async (v: LoginValues) => {
    setServerError(null);
    try {
      const res = await authService.login(v.role, v.userId, v.password);
      if (res.mustChangePassword) {
        setPending(res.creator);
        return;
      }
      signIn(res.creator, v.remember);
      toast.success(`Signed in as ${res.creator.name}`);
      navigate(from && from !== '/login' ? from : '/dashboard', { replace: true });
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, 'Sign-in failed.');
      setServerError({ message: err.message, suspended: err.status === 403 });
    }
  };

  const fill = (id: string, pw: string) => {
    setValue('userId', id, { shouldValidate: true });
    setValue('password', pw, { shouldValidate: true });
    setServerError(null);
  };

  return (
    <div className="w-full max-w-[440px] rounded-[18px] border border-line bg-surface p-6 shadow-pop sm:p-8">
      <h2 className="font-heading text-[28px] font-bold">Sign in</h2>
      <p className="mt-1 text-[15px] text-muted">Choose your role, then enter your ALS User ID.</p>
      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField label="Role" hint={otherRole ? undefined : undefined}>
          <Select {...register('role')} options={ROLES} />
        </FormField>
        {otherRole && (
          <p className="flex items-start gap-2 rounded-ctl bg-info-soft px-3 py-2 text-[13px] text-info" role="status">
            <Info className="mt-0.5 size-4 shrink-0" />
            {ROLES.find((r) => r.value === role)?.label} accounts sign in on their own ALS portal. This portal is for Content Creators only.
          </p>
        )}
        <FormField label="User ID or email" error={errors.userId?.message}>
          <Input autoComplete="username" placeholder="ALS-CC-001" {...register('userId')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message} htmlFor="login-password">
          <div className="relative">
            <Input id="login-password" aria-invalid={errors.password ? true : undefined} aria-describedby={errors.password ? 'login-password-err' : undefined} type={showPw ? 'text' : 'password'} autoComplete="current-password" className="pr-16" {...register('password')} />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              aria-pressed={showPw}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPw ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>
        <div className="flex items-center justify-between gap-2">
          <Checkbox checked={remember} onCheckedChange={(v) => setValue('remember', v)} label="Remember me" />
          <button type="button" onClick={() => setForgotOpen(true)} className="text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Forgot password?
          </button>
        </div>
        {serverError && (
          <div role="alert" className={cn('flex items-start gap-2 rounded-ctl px-3 py-2.5 text-sm font-medium', serverError.suspended ? 'bg-neutral-soft text-ink' : 'bg-error-soft text-error')}>
            {serverError.suspended ? <Lock className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />}
            {serverError.message}
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} disabledReason={otherRole ? 'Choose Content Creator to sign in here.' : null}>
          Sign in
        </Button>
      </form>
      <div className="mt-6 border-t border-line pt-4">
        <button
          type="button"
          aria-expanded={demoOpen}
          onClick={() => setDemoOpen((o) => !o)}
          className="flex items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {demoOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />} Demo accounts
        </button>
        {demoOpen && (
          <ul className="mt-2 space-y-1.5 text-[13px] text-muted">
            {[
              { id: 'ALS-CC-001', pw: 'Creator@123', note: 'Priya Raman, goes to dashboard' },
              { id: 'ALS-CC-003', pw: 'Creator@123', note: 'Meena Lakshmi, games locked' },
              { id: 'ALS-CC-005', pw: 'Temp@123', note: 'Divya N (invited), first-time password' },
              { id: 'ALS-CC-004', pw: 'Creator@123', note: 'Karthik S is suspended: sign-in blocked' },
            ].map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => fill(d.id, d.pw)} className="text-left hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`Fill demo account ${d.id}: ${d.note}`}>
                  <code className="rounded bg-neutral-soft px-1.5 py-0.5 text-[12px] text-ink">{d.id}</code> / <code className="rounded bg-neutral-soft px-1.5 py-0.5 text-[12px] text-ink">{d.pw}</code> {d.note}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ForgotPasswordModal open={forgotOpen} onOpenChange={setForgotOpen} initialId={watch('userId')} />
    </div>
  );
}

function ForgotPasswordModal({ open, onOpenChange, initialId }: { open: boolean; onOpenChange: (o: boolean) => void; initialId: string }) {
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setId(initialId);
      setSent(false);
      setError('');
    }
  }, [open, initialId]);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Reset your password"
      size="sm"
      footer={
        sent ? (
          <Button onClick={() => onOpenChange(false)}>Back to sign in</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                if (!id.trim()) return setError('Enter your User ID or email.');
                setBusy(true);
                await authService.forgot(id.trim()).finally(() => setBusy(false));
                setSent(true);
              }}
            >
              Send reset link
            </Button>
          </>
        )
      }
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-ctl bg-success-soft p-4 text-sm text-success" role="status">
          <Check className="mt-0.5 size-5 shrink-0" />
          <p>
            <strong>Check your inbox.</strong> If that ID exists, a reset link is on its way. (Simulated: no email is sent in this demo.)
          </p>
        </div>
      ) : (
        <FormField label="User ID or email" error={error} hint="We will send a reset link to the email your Super Admin registered.">
          <Input value={id} onChange={(e) => setId(e.target.value)} autoFocus />
        </FormField>
      )}
    </Modal>
  );
}

function FirstPasswordCard({ creator }: { creator: PublicCreator }) {
  const signIn = useSession((s) => s.signIn);
  const setPending = useSession((s) => s.setPending);
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rules = passwordRules(pw);
  const match = confirm.length > 0 && pw === confirm;
  const valid = rules.every((r) => r.ok) && match;
  return (
    <div className="w-full max-w-[440px] rounded-[18px] border border-line bg-surface p-6 shadow-pop sm:p-8">
      <h2 className="font-heading text-[26px] font-bold">Set a new password</h2>
      <p className="mt-1 text-[15px] text-muted">First sign-in for {creator.id}. Choose a password only you know.</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy(true);
          setError('');
          try {
            const res = await authService.setFirstPassword(creator.id, pw);
            signIn(res.creator, false);
            toast.success('Password saved. Welcome to ALS!');
            navigate('/dashboard', { replace: true });
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Could not save the password.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <FormField label="New password" htmlFor="first-new-password">
          <div className="relative">
            <Input id="first-new-password" aria-describedby="first-password-rules" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="pr-16" />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm font-semibold text-primary hover:bg-primary-soft">
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>
        <ul id="first-password-rules" className="space-y-1 text-[13px]" aria-label="Password rules" aria-live="polite">
          {rules.map((r) => (
            <li key={r.id} className={cn('flex items-center gap-2', r.ok ? 'text-success' : 'text-muted')}>
              {r.ok ? <Check className="size-4" /> : <X className="size-4" />} {r.label}
              <span className="sr-only">{r.ok ? 'met' : 'not met'}</span>
            </li>
          ))}
        </ul>
        <FormField label="Confirm password" error={confirm && !match ? 'Passwords do not match.' : undefined}>
          <Input type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </FormField>
        {error && (
          <p role="alert" className="rounded-ctl bg-error-soft px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!valid}>
          Save and continue
        </Button>
        <p className="text-center text-xs text-muted">No email or SMS is sent in this demo.</p>
        <button type="button" onClick={() => setPending(null)} className="mx-auto block text-sm font-semibold text-primary hover:underline">
          Back to sign in
        </button>
      </form>
    </div>
  );
}
