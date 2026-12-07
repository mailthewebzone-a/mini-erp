import { FormEvent, useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { api, errorMessage, Settings } from '../api';
import { useSettings } from '../settings';
import { money } from '../lib/format';
import { ErrorBox } from '../components/ui';

type Form = Omit<Settings, 'demoMode'>;

const CURRENCIES = ['PKR', 'USD', 'AED', 'SAR', 'GBP', 'EUR', 'INR', 'BDT'];

export default function SettingsPage() {
  const { settings, refresh } = useSettings();
  const [form, setForm] = useState<Form>(settings);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => setForm(settings), [settings]);

  const save = useMutation({
    mutationFn: () => api.put('/settings', form),
    onSuccess: () => {
      setSaved(true);
      setError('');
      refresh();
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const set = (key: keyof Form, value: string | number) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-600">{label}</span>
      <input className="input" value={(form[key] as string | number | undefined) ?? ''} onChange={(e) => set(key, props.type === 'number' ? Number(e.target.value) : e.target.value)} {...props} />
    </label>
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-4">
      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">Company details</h2>
          <p className="text-sm text-slate-500">Shown on the login page and printed on invoices and purchase orders.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('companyName', 'Company name *', { required: true })}
          {field('tagline', 'Tagline', { placeholder: 'e.g. Office & IT supplies wholesale' })}
          <div className="sm:col-span-2">{field('address', 'Address')}</div>
          {field('city', 'City')}
          {field('phone', 'Phone')}
          {field('email', 'Email', { type: 'email' })}
          {field('website', 'Website')}
          {field('taxNumber', 'Tax registration (NTN / GST)')}
        </div>
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">Money & tax</h2>
          <p className="text-sm text-slate-500">Changing the currency only changes how amounts are shown. It does not convert old amounts.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Currency</span>
            <select className="input" value={form.currency} onChange={(e) => set('currency', e.target.value)}>
              {[...new Set([form.currency, ...CURRENCIES])].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          {field('taxRate', 'Default sales tax %', { type: 'number', min: 0, max: 100, step: 'any' })}
        </div>
        <p className="text-xs text-slate-400">Example: {money(125000)} with {form.taxRate}% tax.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Invoice footer</h2>
        <textarea
          className="input min-h-24"
          value={form.invoiceNotes ?? ''}
          onChange={(e) => set('invoiceNotes', e.target.value)}
          placeholder="Bank details, payment terms, thank-you note…"
        />
        <p className="text-xs text-slate-400">Copied onto each new invoice when its sales order is confirmed.</p>
      </section>

      {error && <ErrorBox message={error} />}
      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-sm text-emerald-600">
            <CheckCircle2 size={16} /> Saved
          </span>
        )}
        <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</button>
      </div>
    </form>
  );
}
