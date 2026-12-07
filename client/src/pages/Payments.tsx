import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { api, Paged, Payment } from '../api';
import { fmtDate, money } from '../lib/format';
import { Pagination, SearchBox, TableMessage } from '../components/ui';

// All money received, newest first.
export default function Payments() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['payments', { search, page }],
    queryFn: async () => (await api.get<Paged<Payment>>('/invoices/payments/list', { params: { search, page, limit: 20 } })).data,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <SearchBox
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search payment, invoice, customer or reference…"
      />
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={6}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={6}>
                <Wallet size={32} className="mx-auto mb-2 text-slate-300" />
                No payments yet. Record one from an invoice.
              </TableMessage>
            )}
            {data?.items.map((p) => (
              <tr key={p._id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/invoices/${p.invoice}`)}>
                <td className="px-4 py-3 font-medium">{p.number}</td>
                <td className="px-4 py-3 text-slate-600">{fmtDate(p.date)}</td>
                <td className="px-4 py-3">{p.customerName}</td>
                <td className="px-4 py-3 text-indigo-600">{p.invoiceNumber}</td>
                <td className="px-4 py-3 capitalize text-slate-600">
                  {p.method}
                  {p.reference && <div className="text-xs normal-case text-slate-400">{p.reference}</div>}
                </td>
                <td className="px-4 py-3 text-right font-medium text-emerald-700">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
