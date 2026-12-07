import { FormEvent, useState } from 'react';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ShieldCheck, BarChart3, Boxes, Users, Loader2, Crown, Briefcase, User } from 'lucide-react';
import { useAuth } from '../auth';
import { errorMessage } from '../api';
import { Logo, LogoMark, APP_NAME } from '../components/Logo';
import { useSettings } from '../settings';

const DEMO_PASSWORD = 'demo1234';
const demoAccounts = [
  { role: 'Admin', email: 'admin@demo.com', note: 'Full access', icon: Crown },
  { role: 'Manager', email: 'manager@demo.com', note: 'No deleting', icon: Briefcase },
  { role: 'Staff', email: 'staff@demo.com', note: 'Stock only', icon: User },
];

const features = [
  { icon: Boxes, text: 'Inventory with a full stock history' },
  { icon: BarChart3, text: 'Live dashboard and reports' },
  { icon: Users, text: 'Role-based access for your team' },
  { icon: ShieldCheck, text: 'Secure sign-in and encrypted passwords' },
];

export default function Login() {
  const { login } = useAuth();
  const { settings } = useSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const doLogin = async (e: string, p: string) => {
    setBusy(true);
    setError('');
    try {
      await login(e, p);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    doLogin(email, password);
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel (desktop) */}
      <div className="relative hidden w-1/2 overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-cyan-500/20 blur-3xl" />

        <div className="relative">
          <Logo light />
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Run your whole business from <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">one place.</span>
          </h2>
          <p className="mt-4 text-slate-400">Inventory, sales, purchasing and people: organised, connected and always up to date.</p>
          <ul className="mt-8 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <Icon size={18} className="text-cyan-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} {settings.companyName}. Powered by {APP_NAME} ERP.</p>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <LogoMark className="h-11 w-11" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to <span className="font-medium text-slate-700">{settings.companyName}</span></p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Email</span>
              <div className="relative">
                <Mail size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="input pl-10"
                  type="email"
                  autoComplete="username"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Password</span>
              <div className="relative">
                <Lock size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="input px-10"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700" role="alert">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <button className="btn btn-primary w-full justify-center py-2.5" disabled={busy || !email || !password}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {settings.demoMode && (
          <div className="mt-8">
            <div className="relative mb-4 text-center">
              <div className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
              <span className="relative bg-white px-3 text-xs font-medium uppercase tracking-wider text-slate-400">or try a demo account</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {demoAccounts.map(({ role, email: demoEmail, note, icon: Icon }) => (
                <button
                  key={demoEmail}
                  type="button"
                  disabled={busy}
                  onClick={() => doLogin(demoEmail, DEMO_PASSWORD)}
                  className="group flex flex-col items-center gap-1 rounded-xl border border-slate-200 p-3 text-center transition hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50"
                >
                  <Icon size={20} className="text-slate-400 group-hover:text-indigo-600" />
                  <span className="text-sm font-semibold text-slate-700">{role}</span>
                  <span className="text-[11px] text-slate-400">{note}</span>
                </button>
              ))}
            </div>
          </div>
          )}

          <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck size={14} /> Protected sign-in · 5 failed tries locks for 15 minutes
          </p>
        </div>
      </div>
    </div>
  );
}
