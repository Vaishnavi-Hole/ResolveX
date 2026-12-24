import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { ApiError } from '../api/client';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Alert, Button, Card, CardBody, Input } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const LOCAL_DEMO_ACCOUNTS = [
  { label: 'Employee (Asha)', email: 'employee.asha@resolvex.demo' },
  { label: 'Support Agent (Maya)', email: 'agent.maya@resolvex.demo' },
  { label: 'Administrator (Elena)', email: 'admin@resolvex.demo' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/login'
      ? (location.state as { from: string }).from
      : '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Work email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const profile = await login({ email: email.trim(), password });
      notify({
        title: `Signed in as ${profile.fullName}`,
        description: `Role: ${profile.role}`,
        variant: 'success',
      });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
        setFormError(err.message);
      } else {
        setFormError('Unable to reach the authentication server. Confirm the backend is running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoEmail = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('ResolveX@2026!');
    setFieldErrors({});
    setFormError(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <BrandLogo to="/" showTagline />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to overview
        </Link>
      </div>

      <main className="mx-auto my-10 grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Protected Workspace Access
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Sign in to ResolveX
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Access your employee tickets, support agent queues, or administrator settings with
            role-verified JWT permissions and full audit traceability.
          </p>

          {import.meta.env.DEV && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Local Dev Seeded Demo Accounts (Password: <code>ResolveX@2026!</code>)
              </div>
              <div className="flex flex-wrap gap-2">
                {LOCAL_DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => fillDemoEmail(acct.email)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-violet-500/50 hover:text-white"
                  >
                    {acct.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          <Card className="mx-auto max-w-md">
            <CardBody className="space-y-5 p-6 sm:p-8">
              <div>
                <h2 className="text-lg font-semibold text-white">Account Sign In</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Enter your organizational credentials to continue.
                </p>
              </div>

              {formError && (
                <Alert
                  variant="error"
                  title="Sign-in failed"
                  onDismiss={() => setFormError(null)}
                >
                  {formError}
                </Alert>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                <Input
                  label="Work Email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="name@resolvex.demo"
                  requiredMark
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                  leadingIcon={<Mail className="h-4 w-4" />}
                />

                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Minimum 8 characters"
                  requiredMark
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={fieldErrors.password}
                  leadingIcon={<Lock className="h-4 w-4" />}
                  trailingSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="rounded p-1 text-slate-400 transition hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                />

                <Button type="submit" loading={submitting} className="w-full" size="lg">
                  Sign in
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-500">
        ResolveX · Enterprise IT Support Management Platform
      </footer>
    </div>
  );
}
