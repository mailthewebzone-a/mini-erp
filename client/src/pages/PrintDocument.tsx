import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, Invoice, Order } from '../api';
import { useSettings } from '../settings';
import { fmtDate, money } from '../lib/format';
import { LogoMark } from '../components/Logo';

// A clean A4 page for an invoice or purchase order. Opens the browser's print
// dialog, where the user can print or "Save as PDF". No PDF library needed.
// Routes: /print/invoice/:id and /print/purchase/:id
export default function PrintDocument({ kind }: { kind: 'invoice' | 'purchase' }) {
  const { id } = useParams();
  const { settings } = useSettings();

  const { data } = useQuery({
    queryKey: ['print', kind, id],
    queryFn: async () => {
      if (kind === 'invoice') return (await api.get<{ invoice: Invoice }>(`/invoices/${id}`)).data.invoice;
      return (await api.get<Order>(`/purchase-orders/${id}`)).data;
    },
  });

  useEffect(() => {
    if (!data) return;
    document.title = data.number;
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [data]);

  if (!data) return <p className="p-8 text-slate-500">Preparing document…</p>;

  const isInvoice = kind === 'invoice';
  const inv = data as Invoice;
  const po = data as Order;
  const balance = isInvoice ? inv.total - inv.amountPaid : 0;

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 print:hidden">
        <button className="btn btn-ghost" onClick={() => window.close()}>Close</button>
        <button className="btn btn-primary" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>

      <div className="mx-auto max-w-[210mm] bg-white p-[14mm] text-[13px] text-slate-800 shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b pb-6">
          <div className="flex gap-3">
            <LogoMark className="h-12 w-12" />
            <div>
              <h1 className="text-xl font-bold">{settings.companyName}</h1>
              {settings.tagline && <p className="text-slate-500">{settings.tagline}</p>}
              <p className="mt-1 text-slate-600">
                {[settings.address, settings.city].filter(Boolean).join(', ')}
                <br />
                {[settings.phone, settings.email, settings.website].filter(Boolean).join(' · ')}
              </p>
              {settings.taxNumber && <p className="text-slate-600">{settings.taxNumber}</p>}
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold uppercase tracking-wide text-indigo-600">{isInvoice ? 'Invoice' : 'Purchase Order'}</h2>
            <p className="mt-1 font-semibold">{data.number}</p>
            <p className="text-slate-600">Date: {fmtDate(data.date)}</p>
            {isInvoice && <p className="text-slate-600">Due: {fmtDate(inv.dueDate)}</p>}
            {!isInvoice && po.expectedDate && <p className="text-slate-600">Expected: {fmtDate(po.expectedDate)}</p>}
            {isInvoice && inv.salesOrderNumber && <p className="text-slate-600">Order: {inv.salesOrderNumber}</p>}
          </div>
        </header>

        <section className="py-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{isInvoice ? 'Bill to' : 'Supplier'}</p>
          {isInvoice ? (
            <div>
              <p className="font-semibold">{inv.billTo?.name}</p>
              <p className="text-slate-600">{[inv.billTo?.address, inv.billTo?.city].filter(Boolean).join(', ')}</p>
              <p className="text-slate-600">{[inv.billTo?.phone, inv.billTo?.email].filter(Boolean).join(' · ')}</p>
              {inv.billTo?.taxNumber && <p className="text-slate-600">Tax no. {inv.billTo.taxNumber}</p>}
            </div>
          ) : (
            <p className="font-semibold">{po.contactName}</p>
          )}
        </section>

        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-100 text-xs uppercase text-slate-600">
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">{isInvoice ? 'Unit price' : 'Unit cost'}</th>
              <th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l, i) => (
              <tr key={i} className="border-b">
                <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                <td className="px-3 py-2">
                  {l.name} <span className="text-xs text-slate-400">({l.sku})</span>
                </td>
                <td className="px-3 py-2 text-right">{l.quantity}</td>
                <td className="px-3 py-2 text-right">{money(l.price, 2)}</td>
                <td className="px-3 py-2 text-right">{money(l.total, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <dl className="w-64 space-y-1">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(data.subtotal, 2)}</dd></div>
            <div className="flex justify-between"><dt>Tax ({data.taxRate}%)</dt><dd>{money(data.tax, 2)}</dd></div>
            <div className="flex justify-between border-t pt-1 text-base font-bold"><dt>Total</dt><dd>{money(data.total, 2)}</dd></div>
            {isInvoice && (
              <>
                <div className="flex justify-between text-slate-600"><dt>Paid</dt><dd>{money(inv.amountPaid, 2)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd>{money(inv.status === 'void' ? 0 : balance, 2)}</dd></div>
              </>
            )}
          </dl>
        </div>

        {isInvoice && inv.status === 'void' && <p className="mt-6 text-center text-2xl font-bold uppercase text-rose-500">Void</p>}
        {isInvoice && inv.status === 'paid' && <p className="mt-6 text-center text-2xl font-bold uppercase text-emerald-600">Paid</p>}

        {(isInvoice ? inv.notes : po.notes) && (
          <section className="mt-8 border-t pt-4 text-slate-600">
            <p className="whitespace-pre-wrap">{isInvoice ? inv.notes : po.notes}</p>
          </section>
        )}
        <footer className="mt-10 text-center text-xs text-slate-400">This is a computer-generated document.</footer>
      </div>
    </div>
  );
}
