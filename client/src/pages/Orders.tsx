import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, ClipboardList, Receipt } from 'lucide-react';
import { api, Order, OrderKind, Paged } from '../api';
import { useAuth } from '../auth';
import { KINDS } from '../lib/orderKinds';
import { fmtDate, money } from '../lib/format';
import { Pagination, SearchBox, StatusBadge, TableMessage, Tabs } from '../components/ui';

// List page for purchase orders (/purchases) and sales orders (/sales).
export default function Orders({ kind }: { kind: OrderKind }) {
  const cfg = KINDS[kind];
  const { can } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const Icon = kind === 'purchase' ? ClipboardList : Receipt;

  const { data, isLoading } = useQuery({
    queryKey: ['orders', kind, { status, search, page }],
    queryFn: async () => (await api.get<Paged<Order>>(cfg.api, { params: { status: status || undefined, search, page, limit: 15 } })).data,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[{ value: '', label: 'All' }, ...cfg.statuses.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))]}
        />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder={`Search number or ${cfg.contactLabel.toLowerCase()}…`}
          />
          {can('admin', 'manager') && (
            <Link to={`${cfg.base}/new`} className="btn btn-primary">
              <Plus size={16} /> New {cfg.title.toLowerCase()}
            </Link>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">{cfg.contactLabel}</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={5}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={5}>
                <Icon size={32} className="mx-auto mb-2 text-slate-300" />
                No {cfg.plural.toLowerCase()} found.
              </TableMessage>
            )}
            {data?.items.map((o) => (
              <tr key={o._id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`${cfg.base}/${o._id}`)}>
                <td className="px-4 py-3 font-medium text-indigo-600">{o.number}</td>
                <td className="px-4 py-3">{o.contactName}</td>
                <td className="px-4 py-3 text-slate-600">{fmtDate(o.date)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-4 py-3 text-right font-medium">{money(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
