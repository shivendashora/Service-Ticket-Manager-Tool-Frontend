import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, type Location } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash, faListCheck, faPaperclip, faUserShield } from '@fortawesome/free-solid-svg-icons';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/AppLayout';
import { Alert, Button, Field, FullPageSpinner, IconButton, Input } from '../components/ui';
import { buttonClass } from '../lib/styles';

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

const FEATURES = [
  { icon: faListCheck, title: 'Track every request', text: 'Move tickets from open to closed with a clear status trail.' },
  { icon: faUserShield, title: 'Share the work', text: 'Anyone can assign a ticket to anybody; see what is assigned to you and by you.' },
  { icon: faPaperclip, title: 'Rich context', text: 'Attach screenshots and links so nothing gets lost.' },
];

type Mode = 'login' | 'signup';

interface LoginForm {
  name: string;
  email: string;
  password: string;
}

const LoginPage = () => {
  const { user, loading, login, register, sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from?.pathname || '/';

  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState<LoginForm>({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (sessionExpired) setError('Your session has expired. Please sign in again.');
  }, [sessionExpired]);

  if (loading) return <FullPageSpinner />;
  if (user) return <Navigate to={from} replace />;

  const isSignup = mode === 'signup';

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (isSignup && form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await register(form.name.trim(), form.email.trim(), form.password);
      } else {
        await login(form.email.trim(), form.password);
      }
      clearSessionExpired();
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-auth-hero px-12 py-9 text-white md:flex">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-auth-grid" />

        <div className="relative flex items-center gap-2.5">
          <BrandMark light />
          <span className="text-[16px] font-bold tracking-[-0.02em]">SupportDesk</span>
        </div>

        <div className="relative max-w-[460px]">
          <h1 className="text-5xl font-bold leading-[1.1] tracking-[-0.03em]">Customer support, organised.</h1>
          <p className="mt-4 text-[16px] leading-[1.6] text-white/75">
            One place for your team to triage, assign and resolve every customer ticket.
          </p>
          <ul className="mt-9 flex flex-col gap-5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-white/15 bg-white/10">
                  <FontAwesomeIcon icon={f.icon} />
                </span>
                <div className="flex flex-col gap-0.5">
                  <strong>{f.title}</strong>
                  <span className="text-md text-white/68">{f.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[12.5px] text-white/50">© {new Date().getFullYear()} SupportDesk</p>
      </section>

      <section className="grid place-items-center bg-surface px-6 py-10">
        <div className="flex w-full max-w-[380px] flex-col">
          <h2 className="text-3xl font-[650] tracking-[-0.02em]">{isSignup ? 'Create your account' : 'Welcome back'}</h2>
          <p className="mt-1.5 mb-7 text-fg-3">
            {isSignup ? 'Get started in less than a minute.' : 'Sign in to continue to your workspace.'}
          </p>

          <a className={buttonClass({ size: 'lg', block: true })} href={authApi.googleLoginUrl}>
            <GoogleIcon />
            Continue with Google
          </a>

          <div className="my-[22px] flex items-center gap-3 text-xs text-fg-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            <span>or with email</span>
          </div>

          {error && <Alert className="mb-4">{error}</Alert>}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isSignup && (
              <Field label="Full name" htmlFor="name">
                <Input
                  id="name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Jane Cooper"
                  autoComplete="name"
                  required
                />
              </Field>
            )}

            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@company.com"
                autoComplete="email"
                required
              />
            </Field>

            <Field label="Password" htmlFor="password">
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="pr-[42px]"
                  value={form.password}
                  onChange={handleChange}
                  placeholder={isSignup ? 'At least 6 characters' : '••••••••'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                />
                <IconButton
                  icon={showPassword ? faEyeSlash : faEye}
                  className="absolute top-[3px] right-[3px] max-sm:top-[5px]"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                />
              </div>
            </Field>

            <Button type="submit" variant="primary" size="lg" block loading={submitting}>
              {isSignup ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-md text-fg-3">
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              className="font-semibold text-primary-ink hover:underline"
              onClick={() => switchMode(isSignup ? 'login' : 'signup')}
            >
              {isSignup ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
};

export default LoginPage;
