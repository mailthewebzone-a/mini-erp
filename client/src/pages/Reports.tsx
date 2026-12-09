import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingUp, Wallet, ShoppingCart, PiggyBank, Clock, AlertTriangle, Printer, Receipt, Scale } from 'lucide-react';
import { fetchOverview, monthLabel, compact } from '../lib/reports';
import { money, toInputDate } from '../lib/format';
import { Loading, StatCard } from '../components/ui';

const presets = [
  { label: 'This month', from: () => new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
  { label: 'Last 3 months', from: () => new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1) },
  { label: 'This year', from: () => new Date(new Date().getFullYear(), 0, 1) },
  { label: 'Last 12 months', from: () => new Date(new Date().getFullYear(), new Date().getMonth() - 11, 1) },
];

export default function Reports() {
  const [from, setFrom] = useState(toInputDate(presets[3].from()));
  const [to, setTo] = useState(toInputDate());

  const { data, isLoading } = useQuery({
    queryKey: ['reports', from, to],
    queryFn: () => fetchOverview(from, to),
  });

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-end gap-3 print:hidden">
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">From</span>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">To</span>
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              className="btn btn-ghost"
              onClick={() => {
                setFrom(toInputDate(p.from()));
                setTo(toInputDate());
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost ml-auto" onClick={() => window.print()}>
          <Printer size={16} /> Print
        </button>
      </div>

      {isLoading || !data ? (
        <Loading />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Sales (incl. tax)" value={money(data.kpis.sales)} hint={`${data.kpis.invoices} invoices · tax ${money(data.kpis.salesTax)}`} icon={<TrendingUp size={22} />} />
            <StatCard label="Gross profit" value={money(data.kpis.grossProfit)} hint={`${data.kpis.margin}% margin (before tax)`} icon={<PiggyBank size={22} />} tone="bg-emerald-50 text-emerald-600" />
            <StatCard label="Operating expenses" value={money(data.kpis.expenses)} hint="Rent, salaries, bills…" icon={<Receipt size={22} />} tone="bg-orange-50 text-orange-600" />
            <StatCard label="Net profit" value={money(data.kpis.netProfit)} hint={`${data.kpis.netMargin}% net margin`} icon={<Scale size={22} />} tone={data.kpis.netProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'} />
            <StatCard label="Cash collected" value={money(data.kpis.collected)} icon={<Wallet size={22} />} tone="bg-cyan-50 text-cyan-600" />
            <StatCard label="Purchases received" value={money(data.kpis.purchases)} icon={<ShoppingCart size={22} />} tone="bg-violet-50 text-violet-600" />
            <StatCard label="Receivables (all open)" value={money(data.kpis.receivables)} hint="Customers still owe this" icon={<Clock size={22} />} tone="bg-amber-50 text-amber-600" />
            <StatCard label="Overdue" value={money(data.kpis.overdue)} hint={`${data.kpis.overdueCount} invoices past due date`} icon={<AlertTriangle size={22} />} tone="bg-rose-50 text-rose-600" />
          </div>

          <div className="card">
            <h2 className="mb-4 font-semibold">Sales, purchases and expenses by month</h2>
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={data.monthly.map((m) => ({ ...m, label: monthLabel(m.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" fontSize={12} tickLine={false} />
                  <YAxis fontSize={12} tickFormatter={compact} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v: number) => money(v)} />
                  <Legend />
                  <Bar dataKey="sales" name="Sales" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="purchases" name="Purchases" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="mb-3 font-semibold">Profit &amp; loss</h2>
              <dl className="divide-y text-sm">
                {[
                  ['Sales (before tax)', data.kpis.sales - data.kpis.salesTax, ''],
                  ['Cost of goods sold', -(data.kpis.sales - data.kpis.salesTax - data.kpis.grossProfit), 'text-slate-500'],
                  ['Gross profit', data.kpis.grossProfit, 'font-semibold'],
                  ['Operating expenses', -data.kpis.expenses, 'text-slate-500'],
                  ['Net profit', data.kpis.netProfit, data.kpis.netProfit >= 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'],
                ].map(([label, value, cls]) => (
                  <div key={label as string} className={`flex justify-between py-2 ${cls}`}>
                    <dt>{label}</dt>
                    <dd>{money(value as number)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="card">
              <h2 className="mb-3 font-semibold">Expenses by category</h2>
              {data.expensesByCategory.length === 0 && <p className="text-sm text-slate-500">No expenses in this period.</p>}
              {data.expensesByCategory.map((e) => (
                <div key={e.category} className="mb-3">
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{e.category}</span>
                    <span className="font-medium">{money(e.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-orange-500" style={{ width: `${data.kpis.expenses ? (e.total / data.kpis.expenses) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card">
              <h2 className="mb-3 font-semibold">Receivables ageing</h2>
              <p className="mb-3 text-xs text-slate-500">How late open invoices are, today.</p>
              {[
                ['Not yet due', data.aging.current, 'bg-emerald-500'],
                ['1–30 days late', data.aging.d1_30, 'bg-amber-400'],
                ['31–60 days late', data.aging.d31_60, 'bg-orange-500'],
                ['61–90 days late', data.aging.d61_90, 'bg-rose-500'],
                ['Over 90 days', data.aging.d90plus, 'bg-rose-700'],
              ].map(([label, value, color]) => {
                const pct = data.kpis.receivables ? ((value as number) / data.kpis.receivables) * 100 : 0;
                return (
                  <div key={label as string} className="mb-3">
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{label}</span>
                      <span className="font-medium">{money(value as number)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="card">
              <h2 className="mb-3 font-semibold">Top products</h2>
              <ul className="divide-y text-sm">
                {data.topProducts.map((p, i) => (
                  <li key={p.sku} className="flex items-center gap-3 py-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-xs font-semibold">{i + 1}</span>
                    <span className="flex-1">
                      {p.name}
                      <span className="block text-xs text-slate-400">{p.quantity} sold</span>
                    </span>
                    <span className="font-medium">{money(p.revenue)}</span>
                  </li>
                ))}
                {data.topProducts.length === 0 && <li className="py-2 text-slate-500">No sales in this period.</li>}
              </ul>
            </div>

            <div className="card">
              <h2 className="mb-3 font-semibold">Top customers</h2>
              <ul className="divide-y text-sm">
                {data.topCustomers.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-3 py-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-xs font-semibold">{i + 1}</span>
                    <span className="flex-1">
                      {c.name}
                      <span className="block text-xs text-slate-400">
                        {c.invoices} invoices{c.due > 0 && <> · owes {money(c.due)}</>}
                      </span>
                    </span>
                    <span className="font-medium">{money(c.total)}</span>
                  </li>
                ))}
                {data.topCustomers.length === 0 && <li className="py-2 text-slate-500">No sales in this period.</li>}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
