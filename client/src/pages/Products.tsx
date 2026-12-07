import { FormEvent, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, Paged, Product } from '../api';
import { useAuth } from '../auth';
import Modal from '../components/Modal';
import { money } from '../lib/format';

type FormValues = Omit<Product, '_id' | 'lowStock'>;
const emptyForm: FormValues = { name: '', sku: '', category: 'General', unit: 'pcs', price: 0, cost: 0, quantity: 0, reorderLevel: 10 };

export default function Products() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [adjusting, setAdjusting] = useState<Product | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['products', { search, lowStock, page }],
    queryFn: async () => (await api.get<Paged<Product>>('/products', { params: { search, lowStock, page, limit: 10 } })).data,
    placeholderData: keepPreviousData,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`),
    onSuccess: refresh,
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-slate-500">
          {data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}
        </p>
        {can('admin', 'manager') && (
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            + Add product
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          className="input max-w-xs"
          placeholder="Search name or SKU…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(e) => {
              setLowStock(e.target.checked);
              setPage(1);
            }}
          />
          Low stock only
        </label>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">Loading…</td>
              </tr>
            )}
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">No products found.</td>
              </tr>
            )}
            {data?.items.map((p) => (
              <tr key={p._id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-slate-400">{p.sku}</div>
                </td>
                <td className="px-4 py-3">{p.category}</td>
                <td className="px-4 py-3 text-right">{money(p.price)}</td>
                <td className="px-4 py-3 text-right">
                  <span className={p.lowStock ? 'rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700' : ''}>
                    {p.quantity} {p.unit}
                  </span>
                </td>
                <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                  <button className="btn btn-ghost" onClick={() => setAdjusting(p)}>Stock ±</button>
                  {can('admin', 'manager') && (
                    <button className="btn btn-ghost" onClick={() => setEditing(p)}>Edit</button>
                  )}
                  {can('admin') && (
                    <button
                      className="btn btn-danger"
                      onClick={() => confirm(`Delete ${p.name}?`) && remove.mutate(p._id)}
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {editing && (
        <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
      {adjusting && <AdjustStock product={adjusting} onClose={() => setAdjusting(null)} onSaved={refresh} />}
    </div>
  );
}

function ProductForm({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<FormValues>(product ?? emptyForm);
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: (values: FormValues) => (product ? api.put(`/products/${product._id}`, values) : api.post('/products', values)),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const field = (key: keyof FormValues, label: string, type = 'text', disabled = false) => (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-600">{label}</span>
      <input
        className="input disabled:bg-slate-100"
        type={type}
        step="any"
        disabled={disabled}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: type === 'number' ? Number(e.target.value) : e.target.value })}
        required={key === 'name' || key === 'sku'}
      />
    </label>
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form);
  };

  return (
    <Modal title={product ? 'Edit product' : 'Add product'} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid grid-cols-2 gap-3">
        <div className="col-span-2">{field('name', 'Name')}</div>
        {field('sku', 'SKU')}
        {field('category', 'Category')}
        {field('price', 'Selling price', 'number')}
        {field('cost', 'Cost price', 'number')}
        {field('quantity', product ? 'Quantity (use Stock ±)' : 'Opening quantity', 'number', !!product)}
        {field('reorderLevel', 'Reorder level', 'number')}
        {field('unit', 'Unit')}
        {error && <p className="col-span-2 text-sm text-rose-600">{error}</p>}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdjustStock({ product, onClose, onSaved }: { product: Product; onClose: () => void; onSaved: () => void }) {
  const [change, setChange] = useState(0);
  const [reason, setReason] = useState('adjustment');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () => api.post(`/products/${product._id}/adjust`, { change, reason, note }),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <Modal title={`Adjust stock: ${product.name}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-3"
      >
        <p className="text-sm text-slate-500">
          Current stock: <b>{product.quantity}</b> → after change: <b>{product.quantity + change}</b>
        </p>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Change (use a minus sign to remove stock)</span>
          <input className="input" type="number" value={change} onChange={(e) => setChange(Number(e.target.value))} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Reason</span>
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {['purchase', 'sale', 'adjustment', 'return', 'damage'].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
        <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={save.isPending || change === 0}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
