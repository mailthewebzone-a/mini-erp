import { FormEvent, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import { api, errorMessage, Expense, EXPENSE_CATEGORIES, Paged, PAYMENT_METHODS } from '../api';
import { useAuth } from '../auth';
import { fmtDate, money, toInputDate } from '../lib/format';
import Modal from '../components/Modal';
import { Pagination, SearchBox, TableMessage } from '../components/ui';

type ExpensePage = Paged<Expense> & { sum: number };

// Money spent on running the business. Salary rows come from Payroll.
export default function Expenses() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);

  const params = { search, category, month, page, limit: 20 };
  const { data, isLoading } = useQuery({
    queryKey: ['expenses', params],
    queryFn: async () => (await api.get<ExpensePage>('/expenses', { params })).data,
    placeholderData: keepPreviousData,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['expenses'] });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/expenses/${id}`),
    onSuccess: refresh,
    onError: (err) => alert(errorMessage(err)),
  });

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={(v) => reset(() => setSearch(v))} placeholder="Search description, paid to, number…" />
        <select className="input w-auto" value={category} onChange={(e) => reset(() => setCategory(e.target.value))}>
          <option value="">All categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input className="input w-auto" type="month" value={month} onChange={(e) => reset(() => setMonth(e.target.value))} />
        <button className="btn btn-primary ml-auto" onClick={() => setEditing('new')}>
          <Plus size={16} /> Add expense
        </button>
      </div>

      {data && (
        <p className="text-sm text-slate-600">
          {data.total} expenses · total <span className="font-semibold text-slate-900">{money(data.sum)}</span>
        </p>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={7}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={7}>
                <Receipt size={32} className="mx-auto mb-2 text-slate-300" />
                No expenses found.
              </TableMessage>
            )}
            {data?.items.map((x) => (
              <tr key={x._id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 font-medium">{x.number}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDate(x.date)}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{x.category}</span>
                </td>
                <td className="min-w-56 px-4 py-3">
                  {x.description}
                  {x.paidTo && <div className="text-xs text-slate-400">Paid to {x.paidTo}</div>}
                </td>
                <td className="px-4 py-3 capitalize text-slate-600">
                  {x.method}
                  {x.reference && <div className="text-xs normal-case text-slate-400">{x.reference}</div>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-rose-700">{money(x.amount)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {x.payrollRun ? (
                    <span className="text-xs text-slate-400">from payroll</span>
                  ) : (
                    <>
                      <button className="btn btn-ghost px-2" onClick={() => setEditing(x)} aria-label="Edit">
                        <Pencil size={16} />
                      </button>
                      {can('admin') && (
                        <button
                          className="btn btn-ghost px-2 text-rose-600"
                          aria-label="Delete"
                          onClick={() => confirm(`Delete ${x.number}?`) && remove.mutate(x._id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}

      {editing && <ExpenseForm expense={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </div>
  );
}

function ExpenseForm({ expense, onClose, onSaved }: { expense: Expense | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    date: toInputDate(expense?.date ?? new Date()),
    category: expense?.category ?? 'Utilities',
    description: expense?.description ?? '',
    paidTo: expense?.paidTo ?? '',
    amount: expense?.amount ?? 0,
    method: expense?.method ?? 'cash',
    reference: expense?.reference ?? '',
  });
  const [error, setError] = useState('');
  const set = (k: keyof typeof form, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => (expense ? api.put(`/expenses/${expense._id}`, form) : api.post('/expenses', form)),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal title={expense ? `Edit ${expense.number}` : 'Add expense'} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Date *</span>
          <input className="input" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Category *</span>
          <select className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {EXPENSE_CATEGORIES.filter((c) => c !== 'Salaries').map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-slate-600">Description *</span>
          <input className="input" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="e.g. Electricity bill November" required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Paid to</span>
          <input className="input" value={form.paidTo} onChange={(e) => set('paidTo', e.target.value)} placeholder="e.g. LESCO" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Amount *</span>
          <input className="input" type="number" min={0} step="0.01" value={form.amount || ''} onChange={(e) => set('amount', Number(e.target.value))} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Method</span>
          <select className="input capitalize" value={form.method} onChange={(e) => set('method', e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Reference</span>
          <input className="input" value={form.reference} onChange={(e) => set('reference', e.target.value)} placeholder="Bill / cheque no." />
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
