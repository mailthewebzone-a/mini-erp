import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Printer, Wallet } from 'lucide-react';
import { api, errorMessage, Invoice, Payment, PAYMENT_METHODS } from '../api';
import { useAuth } from '../auth';
import { daysOverdue, fmtDate, money, toInputDate } from '../lib/format';
import { ErrorBox, Loading, StatusBadge } from '../components/ui';
import DocumentLines from '../components/DocumentLines';
import Modal from '../components/Modal';

export default function InvoiceView() {
  const { id } = useParams();
  const { can } = useAuth();
  const [paying, setPaying] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', id],
    queryFn: async () => (await api.get<{ invoice: Invoice; payments: Payment[] }>(`/invoices/${id}`)).data,
  });

  if (isLoading || !data) return <Loading />;
  const { invoice, payments } = data;
  const balance = Math.round((invoice.total - invoice.amountPaid) * 100) / 100;
  const open = invoice.status === 'unpaid' || invoice.status === 'partial';
  const late = open && daysOverdue(invoice.dueDate) > 0;

  return (
    <div className="space-y-4">
      <Link to="/invoices" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Invoices
      </Link>

      <div className="card flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold">{invoice.number}</h2>
            <StatusBadge status={late ? 'overdue' : invoice.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            <span className="font-medium text-slate-800">{invoice.customerName}</span> · issued {fmtDate(invoice.date)} · due{' '}
            <span className={late ? 'font-medium text-rose-600' : ''}>{fmtDate(invoice.dueDate)}</span>
            {invoice.salesOrder && (
              <>
                {' '}· order <Link className="text-indigo-600 hover:underline" to={`/sales/${invoice.salesOrder}`}>{invoice.salesOrderNumber}</Link>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/print/invoice/${invoice._id}`} target="_blank" className="btn btn-ghost">
            <Printer size={16} /> Print / PDF
          </Link>
          {open && can('admin', 'manager') && (
            <button className="btn btn-primary" onClick={() => setPaying(true)}>
              <Wallet size={16} /> Record payment
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <DocumentLines
            lines={invoice.lines}
            subtotal={invoice.subtotal}
            taxRate={invoice.taxRate}
            tax={invoice.tax}
            total={invoice.total}
            extra={
              <>
                <div className="flex justify-between text-emerald-700"><dt>Paid</dt><dd>{money(invoice.amountPaid, 2)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd>{money(invoice.status === 'void' ? 0 : balance, 2)}</dd></div>
              </>
            }
          />
        </div>
        <div className="space-y-4">
          <div className="card text-sm">
            <h3 className="mb-2 font-semibold text-slate-500">Bill to</h3>
            <p className="font-medium">{invoice.billTo?.name}</p>
            {invoice.billTo?.address && <p>{invoice.billTo.address}</p>}
            {invoice.billTo?.city && <p>{invoice.billTo.city}</p>}
            {invoice.billTo?.phone && <p className="text-slate-500">{invoice.billTo.phone}</p>}
            {invoice.billTo?.taxNumber && <p className="text-slate-500">Tax no. {invoice.billTo.taxNumber}</p>}
          </div>
          <div className="card text-sm">
            <h3 className="mb-2 font-semibold text-slate-500">Payments</h3>
            {payments.length === 0 ? (
              <p className="text-slate-500">No payments yet.</p>
            ) : (
              <ul className="divide-y">
                {payments.map((p) => (
                  <li key={p._id} className="flex justify-between py-2">
                    <div>
                      <div className="font-medium">{money(p.amount, 2)}</div>
                      <div className="text-xs capitalize text-slate-500">
                        {p.method} · {fmtDate(p.date)} {p.reference && `· ${p.reference}`}
                      </div>
                    </div>
                    <span className="text-xs text-slate-400">{p.number}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {paying && <PaymentForm invoice={invoice} balance={balance} onClose={() => setPaying(false)} />}
    </div>
  );
}

function PaymentForm({ invoice, balance, onClose }: { invoice: Invoice; balance: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState(balance);
  const [method, setMethod] = useState<(typeof PAYMENT_METHODS)[number]>('bank');
  const [date, setDate] = useState(toInputDate());
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () => api.post(`/invoices/${invoice._id}/payments`, { amount, method, date, reference, note }),
    onSuccess: () => {
      ['invoices', 'dashboard', 'reports', 'payments'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal title={`Record payment: ${invoice.number}`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <p className="text-sm text-slate-500 sm:col-span-2">
          Balance due: <b className="text-slate-800">{money(balance, 2)}</b>
        </p>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Amount *</span>
          <input className="input" type="number" min={0.01} max={balance} step="any" value={amount} onChange={(e) => setAmount(Number(e.target.value))} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Method</span>
          <select className="input capitalize" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Reference</span>
          <input className="input" placeholder="Cheque no. / transaction id" value={reference} onChange={(e) => setReference(e.target.value)} />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-slate-600">Note</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <div className="sm:col-span-2"><ErrorBox message={error} /></div>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save payment'}</button>
        </div>
      </form>
    </Modal>
  );
}
