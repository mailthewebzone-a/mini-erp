import { FormEvent, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, UserRound, Users, Wallet } from 'lucide-react';
import { api, DEPARTMENTS, Employee, EMPLOYEE_STATUSES, errorMessage, Paged } from '../api';
import { fmtDate, money, toInputDate } from '../lib/format';
import Modal from '../components/Modal';
import { Pagination, SearchBox, StatCard, StatusBadge, TableMessage, Tabs } from '../components/ui';

type EmployeePage = Paged<Employee> & { headcount: number; monthlyCost: number };
type StatusTab = 'current' | 'left';

export default function Employees() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<StatusTab>('current');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);

  const params = { search, department, page, limit: 20, status: tab === 'left' ? 'left' : undefined };
  const { data, isLoading } = useQuery({
    queryKey: ['employees', params],
    queryFn: async () => (await api.get<EmployeePage>('/hr/employees', { params })).data,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label="Headcount" value={data.headcount} hint="Active and on leave" icon={<Users size={22} />} />
          <StatCard label="Monthly salary cost" value={money(data.monthlyCost)} hint="Basic + allowances" icon={<Wallet size={22} />} tone="bg-emerald-50 text-emerald-600" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          options={[
            { value: 'current', label: 'Current' },
            { value: 'left', label: 'Former' },
          ]}
        />
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, code, designation…"
        />
        <select
          className="input w-auto"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <button className="btn btn-primary ml-auto" onClick={() => setEditing('new')}>
          <Plus size={16} /> Add employee
        </button>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Monthly pay</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={6}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={6}>
                <UserRound size={32} className="mx-auto mb-2 text-slate-300" />
                No employees found.
              </TableMessage>
            )}
            {data?.items.map((e) => (
              <tr key={e._id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="font-medium">{e.name}</div>
                  <div className="text-xs text-slate-400">
                    {e.code} · {e.designation}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{e.department}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDate(e.joinDate)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={e.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-medium">
                  {money(e.basicSalary + e.allowances)}
                  {e.allowances > 0 && <div className="text-xs font-normal text-slate-400">incl. {money(e.allowances)} allowances</div>}
                </td>
                <td className="px-4 py-3 text-right">
                  <button className="btn btn-ghost px-2" onClick={() => setEditing(e)} aria-label="Edit">
                    <Pencil size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}

      {editing && (
        <EmployeeForm
          employee={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ['employees'] })}
        />
      )}
    </div>
  );
}

function EmployeeForm({ employee, onClose, onSaved }: { employee: Employee | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: employee?.name ?? '',
    email: employee?.email ?? '',
    phone: employee?.phone ?? '',
    cnic: employee?.cnic ?? '',
    department: employee?.department ?? 'Sales',
    designation: employee?.designation ?? '',
    joinDate: toInputDate(employee?.joinDate ?? new Date()),
    basicSalary: employee?.basicSalary ?? 0,
    allowances: employee?.allowances ?? 0,
    bankAccount: employee?.bankAccount ?? '',
    address: employee?.address ?? '',
    status: employee?.status ?? 'active',
  });
  const [error, setError] = useState('');
  const set = (k: keyof typeof form, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => (employee ? api.put(`/hr/employees/${employee._id}`, form) : api.post('/hr/employees', form)),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const input = (k: keyof typeof form, label: string, opts: { type?: string; required?: boolean; span?: boolean } = {}) => (
    <label className={`block text-sm ${opts.span ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-slate-600">
        {label} {opts.required && <span className="text-rose-500">*</span>}
      </span>
      <input
        className="input"
        type={opts.type ?? 'text'}
        min={opts.type === 'number' ? 0 : undefined}
        value={form[k] as string | number}
        onChange={(e) => set(k, opts.type === 'number' ? Number(e.target.value) : e.target.value)}
        required={opts.required}
      />
    </label>
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal title={employee ? `Edit ${employee.code}: ${employee.name}` : 'Add employee'} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid max-h-[70vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
        {input('name', 'Full name', { required: true, span: true })}
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Department *</span>
          <select className="input" value={form.department} onChange={(e) => set('department', e.target.value)}>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        {input('designation', 'Designation', { required: true })}
        {input('phone', 'Phone')}
        {input('email', 'Email', { type: 'email' })}
        {input('cnic', 'CNIC')}
        {input('joinDate', 'Joining date', { type: 'date', required: true })}
        {input('basicSalary', 'Basic salary / month', { type: 'number', required: true })}
        {input('allowances', 'Allowances / month', { type: 'number' })}
        {input('bankAccount', 'Bank account')}
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Status</span>
          <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
            {EMPLOYEE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'on_leave' ? 'On leave' : s === 'left' ? 'Left the company' : 'Active'}
              </option>
            ))}
          </select>
        </label>
        {input('address', 'Address', { span: true })}
        {error && <p className="text-sm text-rose-600 sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
