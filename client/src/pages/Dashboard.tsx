import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingUp, Clock, AlertTriangle, Package, Plus, ArrowRight } from 'lucide-react';
import { api, Invoice, Paged, Product } from '../api';
import { useAuth } from '../auth';
import { fetchOverview, monthLabel, compact } from '../lib/reports';
import { daysOverdue, fmtDate, money, toInputDate } from '../lib/format';
import { Loading, StatCard } from '../components/ui';

interface InventorySummary {
  totals: { totalProducts: number; totalUnits: number; stockValue: number; lowStockCount: number };
}

export default function Dashboard() {
  const { can, user } = useAuth();
  const isManager = can('admin', 'manager');

  const startOfMonth = toInputDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const month = useQuery({ queryKey: ['dashboard', 'month'], queryFn: () => fetchOverview(startOfMonth), enabled: isManager });
  const year = useQuery({ queryKey: ['dashboard', 'year'], queryFn: () => fetchOverview(), enabled: isManager });
  const inventory = useQuery({
    queryKey: ['dashboard', 'inventory'],
    queryFn: async () => (await api.get<InventorySummary>('/dashboard/summary')).data,
  });
  const overdue = useQuery({
    queryKey: ['dashboard', 'overdue'],
    queryFn: async () => (await api.get<Paged<Invoice>>('/invoices', { params: { status: 'overdue', limit: 5 } })).data,
    enabled: isManager,
  });
  const lowStock = useQuery({
    queryKey: ['dashboard', 'low-stock'],
    queryFn: async () => (await api.get<Paged<Product>>('/products', { params: { lowStock: true, limit: 6 } })).data,
  });

  if (inventory.isLoading) return <Loading />;
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold text-slate-900">
            {greeting}, {user?.name.split(' ')[0]}
          </h2>
          <p className="text-sm text-slate-500">Here is how the business is doing.</p>
        </div>
        {isManager && (
          <>
            <Link to="/sales/new" className="btn btn-primary"><Plus size={16} /> New sale</Link>
            <Link to="/purchases/new" className="btn btn-ghost"><Plus size={16} /> New purchase</Link>
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isManager && (
          <>
            <StatCard label="Sales this month" value={month.data ? money(month.data.kpis.sales) : '…'} hint={month.data && `${month.data.kpis.invoices} invoices`} icon={<TrendingUp size={22} />} />
            <StatCard label="Customers owe you" value={year.data ? money(year.data.kpis.receivables) : '…'} icon={<Clock size={22} />} tone="bg-amber-50 text-amber-600" />
            <StatCard label="Overdue" value={year.data ? money(year.data.kpis.overdue) : '…'} hint={year.data && `${year.data.kpis.overdueCount} invoices`} icon={<AlertTriangle size={22} />} tone="bg-rose-50 text-rose-600" />
          </>
        )}
        <StatCard
          label="Low-stock products"
          value={inventory.data?.totals.lowStockCount ?? 0}
          hint={`${inventory.data?.totals.totalProducts ?? 0} products · stock value ${money(inventory.data?.totals.stockValue)}`}
          icon={<Package size={22} />}
          tone={inventory.data?.totals.lowStockCount ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}
        />
      </div>

      {isManager && year.data && (
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Sales, last 12 months</h2>
            <Link to="/reports" className="flex items-center gap-1 text-sm text-indigo-600 hover:underline">Full reports <ArrowRight size={14} /></Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={year.data.monthly.map((m) => ({ ...m, label: monthLabel(m.month) }))}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" fontSize={12} tickLine={false} />
                <YAxis fontSize={12} tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v: number) => money(v)} />
                <Area type="monotone" dataKey="sales" name="Sales" stroke="#4f46e5" strokeWidth={2} fill="url(#salesFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {isManager && (
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Overdue invoices</h2>
              <Link to="/invoices" className="text-sm text-indigo-600 hover:underline">All invoices</Link>
            </div>
            {overdue.data?.items.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing overdue. 🎉</p>
            ) : (
              <ul className="divide-y text-sm">
                {overdue.data?.items.map((inv) => (
                  <li key={inv._id}>
                    <Link to={`/invoices/${inv._id}`} className="flex items-center justify-between py-2 hover:bg-slate-50">
                      <span>
                        <span className="font-medium">{inv.customerName}</span>
                        <span className="block text-xs text-slate-400">
                          {inv.number} · due {fmtDate(inv.dueDate)} · {daysOverdue(inv.dueDate)} days late
                        </span>
                      </span>
                      <span className="font-semibold text-rose-600">{money(inv.total - inv.amountPaid)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Running low</h2>
            <Link to="/products" className="text-sm text-indigo-600 hover:underline">Products</Link>
          </div>
          {lowStock.data?.items.length === 0 ? (
            <p className="text-sm text-slate-500">All products are above their reorder level.</p>
          ) : (
            <ul className="divide-y text-sm">
              {lowStock.data?.items.map((p) => (
                <li key={p._id} className="flex items-center justify-between py-2">
                  <span>
                    <span className="font-medium">{p.name}</span>
                    <span className="block text-xs text-slate-400">{p.sku} · reorder at {p.reorderLevel}</span>
                  </span>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                    {p.quantity} {p.unit} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
