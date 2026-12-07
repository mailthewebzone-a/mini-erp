import type { Line } from '../api';
import { money } from '../lib/format';

// Read-only table of lines with totals, used on order and invoice pages.
export default function DocumentLines({
  lines,
  subtotal,
  taxRate,
  tax,
  total,
  priceLabel = 'Price',
  extra,
}: {
  lines: Line[];
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
  priceLabel?: string;
  extra?: React.ReactNode; // more rows under the total (e.g. paid / balance)
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b text-xs uppercase text-slate-500">
          <tr>
            <th className="py-2 pr-4">#</th>
            <th className="py-2 pr-4">Product</th>
            <th className="py-2 pr-4 text-right">Qty</th>
            <th className="py-2 pr-4 text-right">{priceLabel}</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {lines.map((l, i) => (
            <tr key={i}>
              <td className="py-2 pr-4 text-slate-400">{i + 1}</td>
              <td className="py-2 pr-4">
                <div className="font-medium">{l.name}</div>
                <div className="text-xs text-slate-400">{l.sku}</div>
              </td>
              <td className="py-2 pr-4 text-right">{l.quantity}</td>
              <td className="py-2 pr-4 text-right">{money(l.price, 2)}</td>
              <td className="py-2 text-right">{money(l.total, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{money(subtotal, 2)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Tax ({taxRate}%)</dt><dd>{money(tax, 2)}</dd></div>
        <div className="flex justify-between border-t pt-1 text-base font-semibold"><dt>Total</dt><dd>{money(total, 2)}</dd></div>
        {extra}
      </dl>
    </div>
  );
}
