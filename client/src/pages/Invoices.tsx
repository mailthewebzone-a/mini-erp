import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { api, Invoice, Paged } from '../api';
import { daysOverdue, fmtDate, money } from '../lib/format';
import { Pagination, SearchBox, StatusBadge, TableMessage, Tabs } from '../components/ui';

type Filter = '' | 'open' | 'overdue' | 'paid' | 'void';

export default function Invoices() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Filter>('open');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', { status, search, page }],
    queryFn: async () => (await api.get<Paged<Invoice>>('/invoices', { params: { status: status || undefined, search, page, limit: 15 } })).data,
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
          options={[
            { value: 'open', label: 'Unpaid' },
            { value: 'overdue', label: 'Overdue' },
            { value: 'paid', label: 'Paid' },
            { value: 'void', label: 'Void' },
            { value: '', label: 'All' },
          ]}
        />
        <div className="ml-auto">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search invoice, order or customer…"
          />
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={7}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={7}>
                <FileText size={32} className="mx-auto mb-2 text-slate-300" />
                No invoices here. Invoices are created when a sales order is confirmed.
              </TableMessage>
            )}
            {data?.items.map((inv) => {
              const balance = inv.total - inv.amountPaid;
              const late = (inv.status === 'unpaid' || inv.status === 'partial') && daysOverdue(inv.dueDate) > 0;
              return (
                <tr key={inv._id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/invoices/${inv._id}`)}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-indigo-600">{inv.number}</div>
                    <div className="text-xs text-slate-400">{inv.salesOrderNumber}</div>
                  </td>
                  <td className="px-4 py-3">{inv.customerName}</td>
                  <td className="px-4 py-3 text-slate-600">{fmtDate(inv.date)}</td>
                  <td className={`px-4 py-3 ${late ? 'font-medium text-rose-600' : 'text-slate-600'}`}>
                    {fmtDate(inv.dueDate)}
                    {late && <div className="text-xs">{daysOverdue(inv.dueDate)} days late</div>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={late ? 'overdue' : inv.status} />
                  </td>
                  <td className="px-4 py-3 text-right">{money(inv.total)}</td>
                  <td className="px-4 py-3 text-right font-medium">{inv.status === 'void' ? '–' : money(balance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
