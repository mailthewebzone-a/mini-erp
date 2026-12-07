import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { api, Contact, errorMessage, Order, OrderKind, Paged, Product } from '../api';
import { useSettings } from '../settings';
import { KINDS } from '../lib/orderKinds';
import { money, toInputDate } from '../lib/format';
import { ErrorBox, Loading } from '../components/ui';

interface LineDraft {
  key: number; // React key only
  product: string;
  quantity: number;
  price: number;
}

let nextKey = 1;
const emptyLine = (): LineDraft => ({ key: nextKey++, product: '', quantity: 1, price: 0 });

// Create or edit a purchase order (/purchases/new, /purchases/:id/edit)
// or a sales order (/sales/new, /sales/:id/edit).
export default function OrderEditor({ kind }: { kind: OrderKind }) {
  const cfg = KINDS[kind];
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { settings } = useSettings();

  const [contact, setContact] = useState('');
  const [date, setDate] = useState(toInputDate());
  const [expectedDate, setExpectedDate] = useState('');
  const [taxRate, setTaxRate] = useState(cfg.usesSettingsTax ? settings.taxRate : 0);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);
  const [error, setError] = useState('');

  const products = useQuery({
    queryKey: ['products', 'all'],
    queryFn: async () => (await api.get<Paged<Product>>('/products', { params: { limit: 500 } })).data.items,
  });
  const contacts = useQuery({
    queryKey: ['contacts', cfg.contactType, 'all'],
    queryFn: async () => (await api.get<Paged<Contact>>('/contacts', { params: { type: cfg.contactType, limit: 500 } })).data.items,
  });
  const existing = useQuery({
    queryKey: ['order', kind, id],
    queryFn: async () => (await api.get<Order>(`${cfg.api}/${id}`)).data,
    enabled: editing,
  });

  // Fill the form when editing.
  useEffect(() => {
    const o = existing.data;
    if (!o) return;
    setContact(String(o.contact));
    setDate(toInputDate(o.date));
    setExpectedDate(o.expectedDate ? toInputDate(o.expectedDate) : '');
    setTaxRate(o.taxRate);
    setNotes(o.notes ?? '');
    setLines(o.lines.map((l) => ({ key: nextKey++, product: String(l.product), quantity: l.quantity, price: l.price })));
  }, [existing.data]);

  const productById = useMemo(() => new Map((products.data ?? []).map((p) => [p._id, p])), [products.data]);
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.price, 0);
  const tax = Math.round(subtotal * taxRate) / 100;
  const total = subtotal + tax;

  const updateLine = (key: number, patch: Partial<LineDraft>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const chooseProduct = (key: number, productId: string) => {
    const p = productById.get(productId);
    updateLine(key, { product: productId, price: p ? cfg.defaultPrice(p) : 0 });
  };

  const save = useMutation({
    mutationFn: async (andThen: 'save' | 'order' | 'confirm') => {
      const body = {
        contact,
        date,
        expectedDate: expectedDate || null,
        taxRate,
        notes,
        lines: lines.filter((l) => l.product).map(({ product, quantity, price }) => ({ product, quantity, price })),
        ...(kind === 'purchase' && !editing && andThen === 'order' ? { status: 'ordered' } : {}),
      };
      const saved = editing ? (await api.put<Order>(`${cfg.api}/${id}`, body)).data : (await api.post<Order>(cfg.api, body)).data;
      try {
        if (andThen === 'confirm') await api.post(`${cfg.api}/${saved._id}/confirm`);
        if (andThen === 'order' && editing && saved.status === 'draft') await api.post(`${cfg.api}/${saved._id}/order`);
      } catch (err) {
        // The order WAS saved; only the next step failed. Show it with the reason.
        return { saved, stepError: errorMessage(err) };
      }
      return { saved, stepError: '' };
    },
    onSuccess: ({ saved, stepError }) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['order'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      navigate(`${cfg.base}/${saved._id}`, { state: stepError ? { error: `Saved as draft, but: ${stepError}` } : undefined });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const submit = (e: FormEvent, andThen: 'save' | 'order' | 'confirm') => {
    e.preventDefault();
    setError('');
    if (!contact) return setError(`Choose a ${cfg.contactLabel.toLowerCase()}.`);
    if (!lines.some((l) => l.product)) return setError('Add at least one product.');
    save.mutate(andThen);
  };

  if (editing && existing.isLoading) return <Loading />;
  if (products.isLoading || contacts.isLoading) return <Loading />;

  const isDraft = !editing || existing.data?.status === 'draft';

  return (
    <form className="space-y-4" onSubmit={(e) => submit(e, 'save')}>
      <Link to={editing ? `${cfg.base}/${id}` : cfg.base} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Back
      </Link>

      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">
          {editing ? `Edit ${existing.data?.number}` : `New ${cfg.title.toLowerCase()}`}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm lg:col-span-2">
            <span className="mb-1 block text-slate-600">{cfg.contactLabel} *</span>
            <select className="input" value={contact} onChange={(e) => setContact(e.target.value)} required>
              <option value="">Choose a {cfg.contactLabel.toLowerCase()}…</option>
              {contacts.data?.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Date</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          {kind === 'purchase' ? (
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Expected delivery</span>
              <input className="input" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
            </label>
          ) : (
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Tax rate %</span>
              <input className="input" type="number" min={0} max={100} step="any" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} />
            </label>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="min-w-56 px-4 py-3">Product</th>
              <th className="w-28 px-4 py-3">Qty</th>
              <th className="w-40 px-4 py-3">{cfg.priceLabel}</th>
              <th className="w-36 px-4 py-3 text-right">Amount</th>
              <th className="w-12 px-2 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {lines.map((l) => {
              const p = productById.get(l.product);
              const short = kind === 'sales' && p && l.quantity > p.quantity;
              return (
                <tr key={l.key}>
                  <td className="px-4 py-2">
                    <select className="input" value={l.product} onChange={(e) => chooseProduct(l.key, e.target.value)}>
                      <option value="">Choose a product…</option>
                      {products.data?.map((prod) => (
                        <option key={prod._id} value={prod._id}>
                          {prod.name} ({prod.sku}){kind === 'sales' ? `: ${prod.quantity} in stock` : ''}
                        </option>
                      ))}
                    </select>
                    {short && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-amber-600">
                        <AlertTriangle size={12} /> Only {p.quantity} in stock. Confirming will fail until you restock.
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <input className="input" type="number" min={1} step={1} value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: Math.max(1, Math.floor(Number(e.target.value))) })} />
                  </td>
                  <td className="px-4 py-2">
                    <input className="input" type="number" min={0} step="any" value={l.price} onChange={(e) => updateLine(l.key, { price: Number(e.target.value) })} />
                  </td>
                  <td className="px-4 py-2 text-right font-medium">{money(l.quantity * l.price)}</td>
                  <td className="px-2 py-2">
                    <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [emptyLine()]))} aria-label="Remove line">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-col gap-4 border-t p-4 sm:flex-row sm:items-start sm:justify-between">
          <button type="button" className="btn btn-ghost self-start" onClick={() => setLines((ls) => [...ls, emptyLine()])}>
            <Plus size={16} /> Add line
          </button>
          <dl className="w-full max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{money(subtotal, 2)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Tax ({taxRate}%)</dt><dd>{money(tax, 2)}</dd></div>
            <div className="flex justify-between border-t pt-1 text-base font-semibold"><dt>Total</dt><dd>{money(total, 2)}</dd></div>
          </dl>
        </div>
      </div>

      <div className="card">
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Notes</span>
          <textarea className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery instructions, terms, reference…" />
        </label>
      </div>

      {error && <ErrorBox message={error} />}

      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn btn-ghost" disabled={save.isPending}>
          {isDraft ? 'Save as draft' : 'Save changes'}
        </button>
        {kind === 'purchase' && isDraft && (
          <button type="button" className="btn btn-primary" disabled={save.isPending} onClick={(e) => submit(e, 'order')}>
            Save & mark as ordered
          </button>
        )}
        {kind === 'sales' && isDraft && (
          <button type="button" className="btn btn-primary" disabled={save.isPending} onClick={(e) => submit(e, 'confirm')}>
            Save & confirm (creates invoice)
          </button>
        )}
      </div>
    </form>
  );
}
