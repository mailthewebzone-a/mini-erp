import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';
import { errorMessage } from '../api';

const DEMO_PASSWORD = 'demo1234';
const demoAccounts = [
  { role: 'Admin', email: 'admin@demo.com', note: 'full access' },
  { role: 'Manager', email: 'manager@demo.com', note: 'cannot delete' },
  { role: 'Staff', email: 'staff@demo.com', note: 'stock changes only' },
];

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-indigo-600 to-slate-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="text-2xl font-bold">⚙️ MiniERP</h1>
        <p className="mb-6 text-sm text-slate-500">Sign in to your account</p>

        <form onSubmit={onSubmit} className="space-y-3">
          <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <button className="btn btn-primary w-full justify-center" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 border-t pt-4">
          <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Try a demo account</p>
          <div className="grid gap-2">
            {demoAccounts.map((a) => (
              <button key={a.email} className="btn btn-ghost justify-between" disabled={busy} onClick={() => doLogin(a.email, DEMO_PASSWORD)}>
                <span>{a.role}</span>
                <span className="text-xs text-slate-400">{a.note}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
