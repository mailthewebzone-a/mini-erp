import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, CalendarPlus, Printer, Save, Trash2 } from 'lucide-react';
import { api, errorMessage, Paged, PAYMENT_METHODS, PayrollRun } from '../api';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { fmtDate, money } from '../lib/format';
import { ErrorBox, Loading, Pagination, StatusBadge, TableMessage } from '../components/ui';

// "2026-11" -> "November 2026"
export function periodLabel(period: string) {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

function lastMonth() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ---------- List of monthly payroll runs ----------
export default function Payroll() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState(lastMonth());
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['payroll', page],
    queryFn: async () => (await api.get<Paged<PayrollRun>>('/hr/payroll', { params: { page } })).data,
    placeholderData: keepPreviousData,
  });

  const create = useMutation({
    mutationFn: async () => (await api.post<PayrollRun>('/hr/payroll', { period })).data,
    onSuccess: (run) => navigate(`/payroll/${run._id}`),
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Month</span>
          <input className="input w-auto" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={!period || create.isPending} onClick={() => create.mutate()}>
          <CalendarPlus size={16} /> {create.isPending ? 'Preparing…' : 'Prepare payroll'}
        </button>
        <p className="text-sm text-slate-500">Creates a payslip for every current employee from their salary. You can add bonuses or deductions before paying.</p>
        {error && <p className="w-full text-sm text-rose-600">{error}</p>}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Month</th>
              <th className="px-4 py-3">Employees</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Paid on</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={6}>Loading…</TableMessage>}
            {data?.items.length === 0 && <TableMessage colSpan={6}>No payroll yet. Pick a month above.</TableMessage>}
            {data?.items.map((r) => (
              <tr key={r._id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/payroll/${r._id}`)}>
                <td className="px-4 py-3 font-medium text-indigo-600">{r.number}</td>
                <td className="px-4 py-3">{periodLabel(r.period)}</td>
                <td className="px-4 py-3 text-slate-600">{r.employees}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3 text-slate-600">{r.paidAt ? fmtDate(r.paidAt) : '-'}</td>
                <td className="px-4 py-3 text-right font-medium">{money(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

// ---------- One payroll run: payslips, edit, pay ----------
export function PayrollView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can } = useAuth();
  const [edits, setEdits] = useState<Record<string, { bonus: number; deductions: number }>>({});
  const [method, setMethod] = useState('bank');
  const [error, setError] = useState('');

  const { data: run, isLoading, error: loadError } = useQuery({
    queryKey: ['payroll-run', id],
    queryFn: async () => (await api.get<PayrollRun>(`/hr/payroll/${id}`)).data,
  });

  useEffect(() => {
    if (run) setEdits(Object.fromEntries(run.lines.map((l) => [l._id, { bonus: l.bonus, deductions: l.deductions }])));
  }, [run]);

  const done = (r?: PayrollRun) => {
    setError('');
    qc.invalidateQueries({ queryKey: ['payroll'] });
    qc.invalidateQueries({ queryKey: ['expenses'] });
    if (r) qc.setQueryData(['payroll-run', id], r);
  };
  const onError = (err: unknown) => setError(errorMessage(err));

  const save = useMutation({
    mutationFn: async () =>
      (await api.put<PayrollRun>(`/hr/payroll/${id}`, { lines: Object.entries(edits).map(([lineId, v]) => ({ lineId, ...v })) })).data,
    onSuccess: done,
    onError,
  });
  const pay = useMutation({
    mutationFn: async () => (await api.post<PayrollRun>(`/hr/payroll/${id}/pay`, { method })).data,
    onSuccess: done,
    onError,
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/hr/payroll/${id}`),
    onSuccess: () => {
      done();
      navigate('/payroll');
    },
    onError,
  });

  if (isLoading) return <Loading />;
  if (loadError || !run) return <ErrorBox message={errorMessage(loadError)} />;

  const draft = run.status === 'draft';
  const changed = run.lines.some((l) => edits[l._id] && (edits[l._id].bonus !== l.bonus || edits[l._id].deductions !== l.deductions));
  const netOf = (l: PayrollRun['lines'][number]) => l.basic + l.allowances + (edits[l._id]?.bonus ?? l.bonus) - (edits[l._id]?.deductions ?? l.deductions);
  const total = run.lines.reduce((s, l) => s + netOf(l), 0);
  const setEdit = (lineId: string, key: 'bonus' | 'deductions', value: number) =>
    setEdits((e) => ({ ...e, [lineId]: { ...e[lineId], [key]: value } }));

  return (
    <div className="space-y-4">
      <Link to="/payroll" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Payroll
      </Link>

      <div className="card flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">{run.number}</h2>
            <StatusBadge status={run.status} />
          </div>
          <p className="text-sm text-slate-500">
            Salaries for {periodLabel(run.period)} · {run.lines.length} employees
            {run.paidAt && <> · paid {fmtDate(run.paidAt)} by {run.method}</>}
          </p>
        </div>
        <Link to={`/print/payroll/${run._id}`} target="_blank" className="btn btn-ghost">
          <Printer size={16} /> Payslips
        </Link>
        {draft && changed && (
          <button className="btn btn-ghost" disabled={save.isPending} onClick={() => save.mutate()}>
            <Save size={16} /> Save changes
          </button>
        )}
        {draft && can('admin') && (
          <>
            <button className="btn btn-ghost text-rose-600" onClick={() => confirm('Delete this draft payroll?') && remove.mutate()}>
              <Trash2 size={16} />
            </button>
            <select className="input w-auto capitalize" value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <button
              className="btn btn-primary"
              disabled={changed || pay.isPending}
              title={changed ? 'Save your changes first' : undefined}
              onClick={() => confirm(`Pay ${money(run.total)} in salaries? This also records a Salaries expense.`) && pay.mutate()}
            >
              <Banknote size={16} /> Pay salaries
            </button>
          </>
        )}
      </div>
      {error && <ErrorBox message={error} />}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3 text-right">Basic</th>
              <th className="px-4 py-3 text-right">Allowances</th>
              <th className="px-4 py-3 text-right">Bonus</th>
              <th className="px-4 py-3 text-right">Deductions</th>
              <th className="px-4 py-3 text-right">Net pay</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {run.lines.map((l) => (
              <tr key={l._id}>
                <td className="px-4 py-3">
                  <div className="font-medium">{l.name}</div>
                  <div className="text-xs text-slate-400">{l.code} · {l.designation}</div>
                </td>
                <td className="px-4 py-3 text-right">{money(l.basic)}</td>
                <td className="px-4 py-3 text-right">{money(l.allowances)}</td>
                {(['bonus', 'deductions'] as const).map((k) => (
                  <td key={k} className="px-4 py-3 text-right">
                    {draft ? (
                      <input
                        className="input ml-auto w-28 text-right"
                        type="number"
                        min={0}
                        value={edits[l._id]?.[k] ?? 0}
                        onChange={(e) => setEdit(l._id, k, Number(e.target.value))}
                      />
                    ) : (
                      money(l[k])
                    )}
                  </td>
                ))}
                <td className="px-4 py-3 text-right font-semibold">{money(netOf(l))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-semibold">
            <tr>
              <td className="px-4 py-3" colSpan={5}>Total</td>
              <td className="px-4 py-3 text-right">{money(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ---------- Printable payslips, one per page ----------
export function PayslipsPrint() {
  const { id } = useParams();
  const { settings } = useSettings();
  const { data: run } = useQuery({
    queryKey: ['payroll-run', id],
    queryFn: async () => (await api.get<PayrollRun>(`/hr/payroll/${id}`)).data,
  });
  if (!run) return <Loading />;

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 print:hidden">
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={16} /> Print / Save as PDF
        </button>
      </div>
      {run.lines.map((l) => (
        <div key={l._id} className="mx-auto mb-6 max-w-[210mm] break-after-page bg-white p-10 text-sm shadow print:mb-0 print:shadow-none">
          <div className="flex justify-between border-b pb-4">
            <div>
              <h1 className="text-lg font-bold">{settings.companyName}</h1>
              <p className="text-slate-500">{[settings.address, settings.city].filter(Boolean).join(', ')}</p>
            </div>
            <div className="text-right">
              <h2 className="text-lg font-bold text-indigo-600">PAYSLIP</h2>
              <p>{periodLabel(run.period)}</p>
              <p className="text-slate-500">{run.number}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 py-4">
            <p><span className="text-slate-500">Employee:</span> {l.name}</p>
            <p><span className="text-slate-500">Code:</span> {l.code}</p>
            <p><span className="text-slate-500">Department:</span> {l.department}</p>
            <p><span className="text-slate-500">Designation:</span> {l.designation}</p>
          </div>
          <table className="w-full border text-left">
            <tbody className="divide-y">
              <tr><td className="p-2">Basic salary</td><td className="p-2 text-right">{money(l.basic)}</td></tr>
              <tr><td className="p-2">Allowances</td><td className="p-2 text-right">{money(l.allowances)}</td></tr>
              <tr><td className="p-2">Bonus</td><td className="p-2 text-right">{money(l.bonus)}</td></tr>
              <tr><td className="p-2">Deductions</td><td className="p-2 text-right">− {money(l.deductions)}</td></tr>
              <tr className="bg-slate-50 font-bold"><td className="p-2">Net pay</td><td className="p-2 text-right">{money(l.net)}</td></tr>
            </tbody>
          </table>
          <p className="mt-4 text-slate-500">
            {run.status === 'paid' ? `Paid on ${fmtDate(run.paidAt)} by ${run.method}.` : 'Not paid yet.'}
          </p>
          <div className="mt-16 flex justify-between text-slate-500">
            <span className="border-t px-8 pt-1">Employee signature</span>
            <span className="border-t px-8 pt-1">Authorised by</span>
          </div>
        </div>
      ))}
    </div>
  );
}
