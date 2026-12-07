import { FormEvent, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, Trash2, Phone, Mail, MapPin, Users, Truck } from 'lucide-react';
import { api, Contact, ContactType, errorMessage, Paged } from '../api';
import { useAuth } from '../auth';
import { money } from '../lib/format';
import Modal from '../components/Modal';

// One page for both customers and suppliers. App.tsx renders it twice:
//   <Contacts type="customer" />  and  <Contacts type="supplier" />
const labels = {
  customer: { one: 'customer', many: 'customers', icon: Users },
  supplier: { one: 'supplier', many: 'suppliers', icon: Truck },
} as const;

type FormValues = Omit<Contact, '_id' | 'code'>;

function emptyForm(type: ContactType): FormValues {
  return {
    type,
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    taxNumber: '',
    creditLimit: 0,
    paymentTermsDays: type === 'supplier' ? 30 : 0,
    notes: '',
  };
}

export default function Contacts({ type }: { type: ContactType }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Contact | 'new' | null>(null);
  const label = labels[type];
  const EmptyIcon = label.icon;

  const { data, isLoading } = useQuery({
    queryKey: ['contacts', type, { search, page }],
    queryFn: async () => (await api.get<Paged<Contact>>('/contacts', { params: { type, search, page, limit: 10 } })).data,
    placeholderData: keepPreviousData,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['contacts'] });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/contacts/${id}`),
    onSuccess: refresh,
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder={`Search ${label.many}…`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <p className="mr-auto text-sm text-slate-500">{data ? `${data.total} ${data.total === 1 ? label.one : label.many}` : ''}</p>
        {can('admin', 'manager') && (
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus size={16} /> Add {label.one}
          </button>
        )}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3 text-right">{type === 'customer' ? 'Credit limit' : 'Payment terms'}</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading…</td>
              </tr>
            )}
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  <EmptyIcon size={32} className="mx-auto mb-2 text-slate-300" />
                  No {label.many} found.
                </td>
              </tr>
            )}
            {data?.items.map((c) => (
              <tr key={c._id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-400">{c.code}</div>
                </td>
                <td className="px-4 py-3">
                  {c.contactPerson && <div>{c.contactPerson}</div>}
                  <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                    {c.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} /> {c.phone}
                      </span>
                    )}
                    {c.email && (
                      <span className="flex items-center gap-1">
                        <Mail size={12} /> {c.email}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {c.city && (
                    <span className="flex items-center gap-1 text-slate-600">
                      <MapPin size={14} className="text-slate-400" /> {c.city}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {type === 'customer' ? money(c.creditLimit) : c.paymentTermsDays ? `${c.paymentTermsDays} days` : 'On delivery'}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {can('admin', 'manager') && (
                    <button className="btn btn-ghost px-2" onClick={() => setEditing(c)} title="Edit" aria-label="Edit">
                      <Pencil size={15} />
                    </button>
                  )}
                  {can('admin') && (
                    <button
                      className="btn btn-ghost ml-2 px-2 text-rose-600"
                      onClick={() => confirm(`Delete ${c.name}?`) && remove.mutate(c._id)}
                      title="Delete"
                      aria-label="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {editing && (
        <ContactForm type={type} contact={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
    </div>
  );
}

function ContactForm({
  type,
  contact,
  onClose,
  onSaved,
}: {
  type: ContactType;
  contact: Contact | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormValues>(contact ? { ...emptyForm(type), ...contact } : emptyForm(type));
  const [error, setError] = useState('');
  const one = labels[type].one;

  const save = useMutation({
    mutationFn: (values: FormValues) => (contact ? api.put(`/contacts/${contact._id}`, values) : api.post('/contacts', values)),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const set = (key: keyof FormValues, value: string | number) => setForm((f) => ({ ...f, [key]: value }));

  const field = (key: keyof FormValues, labelText: string, opts: { type?: string; span?: boolean; required?: boolean } = {}) => (
    <label className={`block text-sm ${opts.span ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-slate-600">
        {labelText} {opts.required && <span className="text-rose-500">*</span>}
      </span>
      <input
        className="input"
        type={opts.type ?? 'text'}
        min={opts.type === 'number' ? 0 : undefined}
        value={(form[key] as string | number | undefined) ?? ''}
        onChange={(e) => set(key, opts.type === 'number' ? Number(e.target.value) : e.target.value)}
        required={opts.required}
      />
    </label>
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form);
  };

  return (
    <Modal title={contact ? `Edit ${one}: ${contact.code}` : `Add ${one}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid max-h-[70vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
        {field('name', 'Business name', { span: true, required: true })}
        {field('contactPerson', 'Contact person')}
        {field('phone', 'Phone')}
        {field('email', 'Email', { type: 'email' })}
        {field('city', 'City')}
        {field('address', 'Address', { span: true })}
        {field('taxNumber', 'Tax number (NTN / GST)')}
        {type === 'customer'
          ? field('creditLimit', 'Credit limit', { type: 'number' })
          : field('paymentTermsDays', 'Payment terms (days)', { type: 'number' })}
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-slate-600">Notes</span>
          <textarea className="input min-h-20" value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </label>
        {error && <p className="text-sm text-rose-600 sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
