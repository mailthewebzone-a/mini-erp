// Business rules for purchase orders. Routes call these; so does seed.ts.
//
//   draft ──order──▶ ordered ──receive──▶ received   (stock goes up)
//     └──────cancel──────┴──▶ cancelled
import { PurchaseOrder } from '../models/documents';
import { Product } from '../models/Product';
import { StockMovement } from '../models/StockMovement';
import { HttpError } from '../middleware/error';
import { nextNumber } from '../lib/numbering';
import { buildLines, computeTotals, findContact, inTransaction, type OrderInput } from '../lib/documents';

export async function createPurchaseOrder(input: OrderInput & { status?: 'draft' | 'ordered' }, userId: string) {
  const supplier = await findContact(input.contact, 'supplier');
  const lines = await buildLines(input.lines);
  const taxRate = input.taxRate ?? 0; // purchases usually have no tax added here; editable per order
  const date = input.date ?? new Date();
  return PurchaseOrder.create({
    number: await nextNumber('PO', date),
    contact: supplier._id,
    contactName: supplier.name,
    date,
    expectedDate: input.expectedDate ?? undefined,
    status: input.status ?? 'draft',
    lines,
    ...computeTotals(lines, taxRate),
    notes: input.notes,
    createdBy: userId,
  });
}

export async function updatePurchaseOrder(id: string, input: OrderInput) {
  const po = await PurchaseOrder.findById(id);
  if (!po) throw new HttpError(404, 'Purchase order not found');
  if (po.status !== 'draft' && po.status !== 'ordered') {
    throw new HttpError(400, `A ${po.status} purchase order can no longer be changed.`);
  }
  const supplier = await findContact(input.contact, 'supplier');
  const lines = await buildLines(input.lines);
  po.set({
    contact: supplier._id,
    contactName: supplier.name,
    date: input.date ?? po.date,
    expectedDate: input.expectedDate ?? undefined,
    lines,
    ...computeTotals(lines, input.taxRate ?? po.taxRate),
    notes: input.notes,
  });
  return po.save();
}

export async function markOrdered(id: string) {
  const po = await PurchaseOrder.findOneAndUpdate({ _id: id, status: 'draft' }, { status: 'ordered' }, { new: true });
  if (!po) throw new HttpError(400, 'Only a draft purchase order can be marked as ordered.');
  return po;
}

// Goods arrived: add every line to stock, log a stock movement for each, and
// update each product's cost to the latest purchase price. All or nothing.
export async function receivePurchaseOrder(id: string, userId: string, at = new Date()) {
  return inTransaction(async (session) => {
    const po = await PurchaseOrder.findById(id).session(session);
    if (!po) throw new HttpError(404, 'Purchase order not found');
    if (po.status !== 'ordered') {
      throw new HttpError(400, `Only an ordered purchase order can be received (this one is ${po.status}).`);
    }
    for (const line of po.lines) {
      const product = await Product.findByIdAndUpdate(
        line.product,
        { $inc: { quantity: line.quantity }, $set: { cost: line.price } },
        { new: true, session }
      );
      if (!product) throw new HttpError(400, `Product ${line.name} no longer exists.`);
      await StockMovement.create(
        [{ product: product._id, change: line.quantity, quantityAfter: product.quantity, reason: 'purchase', note: po.number, user: userId, createdAt: at, updatedAt: at }],
        { session, timestamps: false }
      );
    }
    po.status = 'received';
    po.receivedAt = at;
    await po.save({ session });
    return po;
  });
}

export async function cancelPurchaseOrder(id: string) {
  const po = await PurchaseOrder.findOneAndUpdate(
    { _id: id, status: { $in: ['draft', 'ordered'] } },
    { status: 'cancelled' },
    { new: true }
  );
  if (!po) throw new HttpError(400, 'Only a draft or ordered purchase order can be cancelled.');
  return po;
}
