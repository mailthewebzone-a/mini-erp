// Business rules for sales orders. Routes call these; so does seed.ts.
//
//   draft ──confirm──▶ confirmed ──deliver──▶ delivered
//     │     (stock goes down, invoice is created)
//     └──cancel──▶ cancelled   (a confirmed order can be cancelled while its
//                               invoice has no payments: stock comes back, invoice is voided)
import { SalesOrder, Invoice } from '../models/documents';
import { Product } from '../models/Product';
import { StockMovement } from '../models/StockMovement';
import { getSettings } from '../models/Settings';
import { HttpError } from '../middleware/error';
import { nextNumber } from '../lib/numbering';
import { buildLines, computeTotals, findContact, inTransaction, round2, type OrderInput } from '../lib/documents';

export async function createSalesOrder(input: OrderInput, userId: string) {
  const customer = await findContact(input.contact, 'customer');
  const lines = await buildLines(input.lines);
  const taxRate = input.taxRate ?? (await getSettings()).taxRate;
  const date = input.date ?? new Date();
  return SalesOrder.create({
    number: await nextNumber('SO', date),
    contact: customer._id,
    contactName: customer.name,
    date,
    status: 'draft',
    lines,
    ...computeTotals(lines, taxRate),
    notes: input.notes,
    createdBy: userId,
  });
}

export async function updateSalesOrder(id: string, input: OrderInput) {
  const so = await SalesOrder.findById(id);
  if (!so) throw new HttpError(404, 'Sales order not found');
  if (so.status !== 'draft') throw new HttpError(400, 'Only a draft sales order can be changed.');
  const customer = await findContact(input.contact, 'customer');
  const lines = await buildLines(input.lines);
  so.set({
    contact: customer._id,
    contactName: customer.name,
    date: input.date ?? so.date,
    lines,
    ...computeTotals(lines, input.taxRate ?? so.taxRate),
    notes: input.notes,
  });
  return so.save();
}

// Unpaid amount a customer still owes across all open invoices.
export async function customerBalance(customerId: unknown, session?: import('mongoose').ClientSession) {
  const [row] = await Invoice.aggregate([
    { $match: { customer: customerId, status: { $in: ['unpaid', 'partial'] } } },
    { $group: { _id: null, due: { $sum: { $subtract: ['$total', '$amountPaid'] } } } },
  ]).session(session ?? null);
  return round2(row?.due ?? 0);
}

// The big one. In ONE transaction:
//  1. check the customer's credit limit
//  2. take every line out of stock (fails if there isn't enough)
//  3. create the invoice
//  4. mark the order confirmed
export async function confirmSalesOrder(id: string, userId: string, at = new Date()) {
  const settings = await getSettings();
  return inTransaction(async (session) => {
    const so = await SalesOrder.findById(id).session(session);
    if (!so) throw new HttpError(404, 'Sales order not found');
    if (so.status !== 'draft') throw new HttpError(400, `Only a draft sales order can be confirmed (this one is ${so.status}).`);

    const customer = await findContact(String(so.contact), 'customer', session);

    // Credit limit 0 means "no limit set".
    if (customer.creditLimit > 0) {
      const owed = await customerBalance(customer._id, session);
      if (owed + so.total > customer.creditLimit) {
        throw new HttpError(
          400,
          `Credit limit exceeded for ${customer.name}: already owes ${owed.toLocaleString()}, this order is ${so.total.toLocaleString()}, limit is ${customer.creditLimit.toLocaleString()}.`
        );
      }
    }

    for (const line of so.lines) {
      // The quantity condition makes this safe even if two orders confirm at the same moment.
      const product = await Product.findOneAndUpdate(
        { _id: line.product, quantity: { $gte: line.quantity } },
        { $inc: { quantity: -line.quantity } },
        { new: true, session }
      );
      if (!product) {
        const current = await Product.findById(line.product).session(session);
        throw new HttpError(400, `Not enough stock for ${line.name}: need ${line.quantity}, have ${current?.quantity ?? 0}.`);
      }
      line.cost = product.cost; // remember cost for profit reports
      await StockMovement.create(
        [{ product: product._id, change: -line.quantity, quantityAfter: product.quantity, reason: 'sale', note: so.number, user: userId, createdAt: at, updatedAt: at }],
        { session, timestamps: false }
      );
    }

    const dueDate = new Date(at);
    dueDate.setDate(dueDate.getDate() + (customer.paymentTermsDays || 0));

    const [invoice] = await Invoice.create(
      [
        {
          number: await nextNumber('INV', at, session),
          salesOrder: so._id,
          salesOrderNumber: so.number,
          customer: customer._id,
          customerName: customer.name,
          billTo: {
            name: customer.name,
            code: customer.code,
            address: customer.address,
            city: customer.city,
            phone: customer.phone,
            email: customer.email,
            taxNumber: customer.taxNumber,
          },
          date: at,
          dueDate,
          lines: so.lines,
          subtotal: so.subtotal,
          taxRate: so.taxRate,
          tax: so.tax,
          total: so.total,
          notes: settings.invoiceNotes,
        },
      ],
      { session }
    );

    so.status = 'confirmed';
    so.confirmedAt = at;
    so.invoice = invoice._id;
    await so.save({ session });
    return { order: so, invoice };
  });
}

export async function deliverSalesOrder(id: string, at = new Date()) {
  const so = await SalesOrder.findOneAndUpdate({ _id: id, status: 'confirmed' }, { status: 'delivered', deliveredAt: at }, { new: true });
  if (!so) throw new HttpError(400, 'Only a confirmed sales order can be marked as delivered.');
  return so;
}

export async function cancelSalesOrder(id: string, userId: string) {
  return inTransaction(async (session) => {
    const so = await SalesOrder.findById(id).session(session);
    if (!so) throw new HttpError(404, 'Sales order not found');
    if (so.status === 'draft') {
      so.status = 'cancelled';
      return so.save({ session });
    }
    if (so.status !== 'confirmed') throw new HttpError(400, `A ${so.status} sales order cannot be cancelled.`);

    const invoice = await Invoice.findById(so.invoice).session(session);
    if (invoice && invoice.amountPaid > 0) {
      throw new HttpError(400, `Invoice ${invoice.number} already has payments. Refunds are not supported yet.`);
    }
    // Put the stock back.
    for (const line of so.lines) {
      const product = await Product.findByIdAndUpdate(line.product, { $inc: { quantity: line.quantity } }, { new: true, session });
      if (product) {
        await StockMovement.create(
          [{ product: product._id, change: line.quantity, quantityAfter: product.quantity, reason: 'return', note: `${so.number} cancelled`, user: userId }],
          { session }
        );
      }
    }
    if (invoice) {
      invoice.status = 'void';
      await invoice.save({ session });
    }
    so.status = 'cancelled';
    return so.save({ session });
  });
}
