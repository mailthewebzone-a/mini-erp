import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { api, Paged } from '../api';
import { fmtDateTime } from '../lib/format';
import { Pagination, SearchBox, TableMessage } from '../components/ui';

interface LogEntry {
  _id: string;
  userName: string;
  action: string;
  entity: string;
  summary: string;
  createdAt: string;
}

const ENTITIES = [
  ['', 'Everything'],
  ['sales-order', 'Sales orders'],
  ['invoice', 'Payments'],
  ['purchase-order', 'Purchase orders'],
  ['product', 'Products & stock'],
  ['contact', 'Customers & suppliers'],
  ['user', 'Users'],
  ['settings', 'Settings'],
];

// Who did what, when. Admins only.
export default function Activity() {
  const [entity, setEntity] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['activity', { entity, search, page }],
    queryFn: async () => (await api.get<Paged<LogEntry>>('/activity', { params: { entity: entity || undefined, search, page } })).data,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <select
          className="input max-w-xs"
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
          }}
        >
          {ENTITIES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search text or person…"
        />
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">What happened</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <TableMessage colSpan={3}>Loading…</TableMessage>}
            {data?.items.length === 0 && (
              <TableMessage colSpan={3}>
                <History size={32} className="mx-auto mb-2 text-slate-300" />
                No activity yet.
              </TableMessage>
            )}
            {data?.items.map((e) => (
              <tr key={e._id}>
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fmtDateTime(e.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium">{e.userName}</td>
                <td className="px-4 py-3">{e.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
