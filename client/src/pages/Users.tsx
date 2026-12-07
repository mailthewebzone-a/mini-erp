import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, KeyRound, Pencil } from 'lucide-react';
import { api, errorMessage, ManagedUser, Role } from '../api';
import { useAuth } from '../auth';
import { fmtDate } from '../lib/format';
import { ErrorBox, StatusBadge, TableMessage } from '../components/ui';
import Modal from '../components/Modal';

const ROLES: { value: Role; label: string; help: string }[] = [
  { value: 'admin', label: 'Admin', help: 'Everything, including users, settings and deleting' },
  { value: 'manager', label: 'Manager', help: 'Sales, purchases, payments, reports. Cannot delete or manage users' },
  { value: 'staff', label: 'Staff', help: 'Warehouse: view, adjust stock, receive and deliver goods' },
];

export default function Users() {
  const { user: me } = useAuth();
  const [editing, setEditing] = useState<ManagedUser | 'new' | null>(null);
  const [resetting, setResetting] = useState<ManagedUser | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<ManagedUser[]>('/users')).data,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">People who can log in to your company's ERP.</p>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          <Plus size={16} /> Add user
        </button>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={5}>Loading…</TableMessage>}
            {data?.map((u) => (
              <tr key={u.id} className={u.isActive ? '' : 'opacity-60'}>
                <td className="px-4 py-3">
                  <div className="font-medium">
                    {u.name} {u.id === me?.id && <span className="text-xs text-slate-400">(you)</span>}
                  </div>
                  <div className="text-xs text-slate-400">{u.email}</div>
                </td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3"><StatusBadge status={u.isActive ? 'active' : 'inactive'} /></td>
                <td className="px-4 py-3 text-slate-600">{fmtDate(u.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button className="btn btn-ghost px-2" title="Edit" aria-label="Edit" onClick={() => setEditing(u)}><Pencil size={15} /></button>
                  <button className="btn btn-ghost ml-2 px-2" title="Reset password" aria-label="Reset password" onClick={() => setResetting(u)}><KeyRound size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && <UserForm user={editing === 'new' ? null : editing} isMe={editing !== 'new' && editing.id === me?.id} onClose={() => setEditing(null)} />}
      {resetting && <ResetPassword user={resetting} onClose={() => setResetting(null)} />}
    </div>
  );
}

function UserForm({ user, isMe, onClose }: { user: ManagedUser | null; isMe: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'staff');
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: async () => {
      if (user) await api.put(`/users/${user.id}`, { name, role, isActive });
      else await api.post('/users', { name, email, role, password });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal title={user ? `Edit ${user.name}` : 'Add user'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Full name *</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Email (used to log in) *</span>
          <input className="input disabled:bg-slate-100" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!user} required />
        </label>
        {!user && (
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Starting password *</span>
            <input className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <span className="mt-1 block text-xs text-slate-400">At least 8 characters with a letter and a number. Ask them to change it after first login.</span>
          </label>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm text-slate-600">Role</legend>
          {ROLES.map((r) => (
            <label key={r.value} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${role === r.value ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200'} ${isMe ? 'cursor-not-allowed opacity-60' : ''}`}>
              <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} disabled={isMe} />
              <span>
                <span className="font-medium">{r.label}</span>
                <span className="block text-xs text-slate-500">{r.help}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {user && !isMe && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Account is active (untick to block this person from logging in)
          </label>
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const save = useMutation({
    mutationFn: () => api.post(`/users/${user.id}/reset-password`, { password }),
    onSuccess: () => setDone(true),
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <Modal title={`Reset password: ${user.name}`} onClose={onClose}>
      {done ? (
        <div className="space-y-4 text-sm">
          <p>Password changed. Give the new password to {user.name} privately.</p>
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onClose}>Done</button></div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-3"
        >
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">New password</span>
            <input className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <span className="mt-1 block text-xs text-slate-400">At least 8 characters with a letter and a number.</span>
          </label>
          {error && <ErrorBox message={error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={save.isPending}>Reset password</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
