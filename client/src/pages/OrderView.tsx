import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Send, PackageCheck, CheckCircle2, Truck, XCircle, FileText, Printer } from 'lucide-react';
import { api, errorMessage, Order, OrderKind } from '../api';
import { useAuth } from '../auth';
import { KINDS } from '../lib/orderKinds';
import { fmtDate, fmtDateTime } from '../lib/format';
import { ErrorBox, Loading, StatusBadge } from '../components/ui';
import DocumentLines from '../components/DocumentLines';

// One purchase order or sales order, with the buttons for its next steps.
export default function OrderView({ kind }: { kind: OrderKind }) {
  const cfg = KINDS[kind];
  const { id } = useParams();
  const { can } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string>((location.state as { error?: string } | null)?.error ?? '');

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', kind, id],
    queryFn: async () => (await api.get<Order>(`${cfg.api}/${id}`)).data,
  });

  const action = useMutation({
    mutationFn: async (step: string) => (await api.post(`${cfg.api}/${id}/${step}`)).data,
    onSuccess: () => {
      setError('');
      ['order', 'orders', 'products', 'invoices', 'dashboard', 'reports'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    },
    onError: (err) => setError(errorMessage(err)),
  });

  if (isLoading || !order) return <Loading />;

  const run = (step: string, question?: string) => {
    if (question && !confirm(question)) return;
    action.mutate(step);
  };

  const manager = can('admin', 'manager');
  const busy = action.isPending;
  const s = order.status;

  return (
    <div className="space-y-4">
      <Link to={cfg.base} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> {cfg.plural}
      </Link>

      <div className="card flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold">{order.number}</h2>
            <StatusBadge status={s} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {cfg.contactLabel}: <span className="font-medium text-slate-800">{order.contactName}</span> · {fmtDate(order.date)}
            {order.expectedDate && <> · expected {fmtDate(order.expectedDate)}</>}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {kind === 'purchase' && (
            <Link to={`/print/purchase/${order._id}`} target="_blank" className="btn btn-ghost">
              <Printer size={16} /> Print
            </Link>
          )}
          {manager && (s === 'draft' || (kind === 'purchase' && s === 'ordered')) && (
            <button className="btn btn-ghost" onClick={() => navigate(`${cfg.base}/${order._id}/edit`)}>
              <Pencil size={16} /> Edit
            </button>
          )}
          {kind === 'purchase' && manager && s === 'draft' && (
            <button className="btn btn-primary" disabled={busy} onClick={() => run('order')}>
              <Send size={16} /> Mark as ordered
            </button>
          )}
          {kind === 'purchase' && s === 'ordered' && (
            <button className="btn btn-primary" disabled={busy} onClick={() => run('receive', `Receive all goods on ${order.number}? Stock will go up.`)}>
              <PackageCheck size={16} /> Receive goods
            </button>
          )}
          {kind === 'sales' && manager && s === 'draft' && (
            <button className="btn btn-primary" disabled={busy} onClick={() => run('confirm', `Confirm ${order.number}? Stock will go down and an invoice will be created.`)}>
              <CheckCircle2 size={16} /> Confirm & invoice
            </button>
          )}
          {kind === 'sales' && s === 'confirmed' && (
            <button className="btn btn-primary" disabled={busy} onClick={() => run('deliver')}>
              <Truck size={16} /> Mark delivered
            </button>
          )}
          {order.invoice && (
            <Link to={`/invoices/${order.invoice._id}`} className="btn btn-ghost">
              <FileText size={16} /> Invoice {order.invoice.number}
            </Link>
          )}
          {manager && (s === 'draft' || s === 'ordered' || (kind === 'sales' && s === 'confirmed')) && (
            <button
              className="btn btn-ghost text-rose-600"
              disabled={busy}
              onClick={() =>
                run('cancel', kind === 'sales' && s === 'confirmed' ? `Cancel ${order.number}? Stock goes back and the invoice is voided.` : `Cancel ${order.number}?`)
              }
            >
              <XCircle size={16} /> Cancel
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBox message={error} />}

      <div className="card">
        <DocumentLines lines={order.lines} subtotal={order.subtotal} taxRate={order.taxRate} tax={order.tax} total={order.total} priceLabel={cfg.priceLabel} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {order.notes && (
          <div className="card">
            <h3 className="mb-1 text-sm font-semibold text-slate-500">Notes</h3>
            <p className="whitespace-pre-wrap text-sm">{order.notes}</p>
          </div>
        )}
        <div className="card text-sm">
          <h3 className="mb-2 text-sm font-semibold text-slate-500">History</h3>
          <ul className="space-y-1 text-slate-600">
            <li>Created {fmtDateTime(order.createdAt)}{order.createdBy && ` by ${order.createdBy.name}`}</li>
            {order.receivedAt && <li>Goods received {fmtDateTime(order.receivedAt)}</li>}
            {order.confirmedAt && <li>Confirmed {fmtDateTime(order.confirmedAt)}</li>}
            {order.deliveredAt && <li>Delivered {fmtDateTime(order.deliveredAt)}</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
