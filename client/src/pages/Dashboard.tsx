import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
    { label: 'Products', value: totals.totalProducts },
    { label: 'Units in stock', value: totals.totalUnits.toLocaleString() },
    { label: 'Stock value (cost)', value: money(totals.stockValue) },
    { label: 'Low-stock items', value: totals.lowStockCount, warn: totals.lowStockCount > 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className={`mt-1 text-2xl font-bold ${c.warn ? 'text-rose-600' : ''}`}>{c.value}</p>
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
