import mongoose, { type ClientSession } from 'mongoose';
import { z } from 'zod';
import { Product } from '../models/Product';
import { Contact, type ContactType } from '../models/Contact';
import { HttpError } from '../middleware/error';

// Shared helpers for purchase orders, sales orders and invoices.

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

// What the browser sends for one line. Name/SKU are looked up on the server,
// never trusted from the browser.
export const lineInput = z.object({
  product: objectId,
  quantity: z.coerce.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1').max(1_000_000),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(1_000_000_000),
});
export type LineInput = z.infer<typeof lineInput>;

export const orderInput = z.object({
  contact: objectId,
  date: z.coerce.date().optional(),
  expectedDate: z.coerce.date().optional().nullable(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().trim().max(2000).optional(),
  lines: z.array(lineInput).min(1, 'Add at least one product').max(200),
});
export type OrderInput = z.infer<typeof orderInput>;

export async function buildLines(input: LineInput[], session?: ClientSession) {
  const ids = [...new Set(input.map((l) => l.product))];
  const products = await Product.find({ _id: { $in: ids }, isActive: true }).session(session ?? null);
  const byId = new Map(products.map((p) => [p.id as string, p]));
  return input.map((l) => {
    const p = byId.get(l.product);
    if (!p) throw new HttpError(400, 'One of the products no longer exists. Remove it and try again.');
    const price = round2(l.price);
    return { product: p._id, name: p.name, sku: p.sku, quantity: l.quantity, price, total: round2(price * l.quantity) };
  });
}

export function computeTotals(lines: { total: number }[], taxRate: number) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.total, 0));
  const tax = round2((subtotal * taxRate) / 100);
  return { subtotal, taxRate, tax, total: round2(subtotal + tax) };
}

export async function findContact(id: string, type: ContactType, session?: ClientSession) {
  const contact = await Contact.findOne({ _id: id, type, isActive: true }).session(session ?? null);
  if (!contact) throw new HttpError(400, `Please choose a valid ${type}.`);
  return contact;
}

// Runs fn inside a MongoDB transaction: everything succeeds, or nothing is saved.
export async function inTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => fn(session));
  } finally {
    await session.endSession();
  }
}
