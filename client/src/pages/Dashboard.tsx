import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Package, Layers, DollarSign, AlertTriangle } from 'lucide-react';
import { api } from '../api';

interface Summary {
  totals: { totalProducts: number; totalUnits: number; stockValue: number; lowStockCount: number };
  byCategory: { category: string; units: number }[];
  recentMovements: {
    _id: string;
    change: number;
    reason: string;
    createdAt: string;
    product?: { name: string; sku: string };
    user?: { name: string };
  }[];
}

const money = (n: number) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get<Summary>('/dashboard/summary')).data,
  });

  if (isLoading) return <p className="text-slate-500">Loading dashboard…</p>;
  if (error || !data) return <p className="text-rose-600">Could not load the dashboard.</p>;

  const { totals } = data;
  const cards = [
    { label: 'Products', value: totals.totalProducts, icon: Package, tone: 'bg-indigo-50 text-indigo-600' },
    { label: 'Units in stock', value: totals.totalUnits.toLocaleString(), icon: Layers, tone: 'bg-cyan-50 text-cyan-600' },
    { label: 'Stock value (cost)', value: money(totals.stockValue), icon: DollarSign, tone: 'bg-emerald-50 text-emerald-600' },
    {
      label: 'Low-stock items',
      value: totals.lowStockCount,
      icon: AlertTriangle,
      tone: totals.lowStockCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500',
      warn: totals.lowStockCount > 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone, warn }) => (
          <div key={label} className="card flex items-center gap-4">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${tone}`}>
              <Icon size={22} />
            </span>
            <div>
              <p className="text-sm text-slate-500">{label}</p>
              <p className={`text-2xl font-bold ${warn ? 'text-rose-600' : 'text-slate-900'}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 font-semibold">Units by category</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.byCategory}>
                <XAxis dataKey="category" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="units" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="mb-4 font-semibold">Recent stock movements</h2>
          {data.recentMovements.length === 0 ? (
            <p className="text-sm text-slate-500">No movements yet. Adjust stock on the Inventory page.</p>
          ) : (
            <ul className="divide-y text-sm">
              {data.recentMovements.map((m) => (
                <li key={m._id} className="flex items-center justify-between py-2">
                  <span>
                    {m.product?.name ?? 'Deleted product'}
                    <span className="ml-2 text-xs capitalize text-slate-400">
                      {m.reason} · {m.user?.name}
                    </span>
                  </span>
                  <span className={m.change > 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>
                    {m.change > 0 ? '+' : ''}
                    {m.change}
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
