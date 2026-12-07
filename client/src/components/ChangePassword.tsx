import { FormEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage } from '../api';
import { ErrorBox } from './ui';
import Modal from './Modal';

export default function ChangePassword({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const save = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => setDone(true),
    onError: (err) => setError(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== repeat) return setError('The two new passwords do not match.');
    setError('');
    save.mutate();
  };

  return (
    <Modal title="Change your password" onClose={onClose}>
      {done ? (
        <div className="space-y-4 text-sm">
          <p>Your password has been changed.</p>
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onClose}>Done</button></div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Current password</span>
            <input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">New password</span>
            <input className="input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} required minLength={8} />
            <span className="mt-1 block text-xs text-slate-400">At least 8 characters with a letter and a number.</span>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">New password again</span>
            <input className="input" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required />
          </label>
          {error && <ErrorBox message={error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={save.isPending}>Change password</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
