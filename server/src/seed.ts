// DEMO database: run `npm run seed`.
// WARNING: deletes ALL data first. Never run it on a client's database;
// for a real client use `npm run setup-company` instead.
//
// Creates demo users, products, contacts and about 6 months of history
// (purchases, sales, invoices, payments) by calling the same services the
// API uses, so the demo data follows every business rule.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { User } from './models/User';
import { Product } from './models/Product';
import { StockMovement } from './models/StockMovement';
import { Contact } from './models/Contact';
import { Settings } from './models/Settings';
import { Counter } from './models/Counter';
import { AuditLog } from './models/AuditLog';
import { LoginAttempt } from './models/LoginAttempt';
import { PurchaseOrder, SalesOrder, Invoice, Payment } from './models/documents';
import { demoContacts } from './seed-contacts';
import { createPurchaseOrder, receivePurchaseOrder } from './services/purchasing';
import { createSalesOrder, confirmSalesOrder, deliverSalesOrder } from './services/sales';
import { recordPayment } from './services/invoices';

const DEMO_PASSWORD = 'demo1234';

// Small deterministic random generator, so every seed gives the same data.
let state = 42;
const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

function daysAgo(n: number, hour = 11) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, between(0, 59), 0, 0);
  return d;
}

async function seed() {
  await connectDB();
  await Promise.all(
    [User, Product, StockMovement, Contact, Settings, Counter, AuditLog, LoginAttempt, PurchaseOrder, SalesOrder, Invoice, Payment].map((m) =>
      (m as unknown as mongoose.Model<unknown>).deleteMany({})
    )
  );

  await Settings.create({
    key: 'main',
    companyName: 'Nexora Trading Co.',
    tagline: 'Office & IT supplies wholesale',
    address: '45-B Main Boulevard, Gulberg III',
    city: 'Lahore',
    phone: '042-3500-1122',
    email: 'accounts@nexora-demo.example',
    website: 'www.nexora-demo.example',
    taxNumber: 'NTN 7654321-0',
    currency: 'PKR',
    taxRate: 18,
    invoiceNotes: 'Thank you for your business. Please pay by bank transfer to Meezan Bank A/C 0123-456789 or by cheque.',
    demoMode: true,
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const [admin, manager, staff] = await User.create([
    { name: 'Admin User', email: 'admin@demo.com', role: 'admin', passwordHash },
    { name: 'Maria Manager', email: 'manager@demo.com', role: 'manager', passwordHash },
    { name: 'Sam Staff', email: 'staff@demo.com', role: 'staff', passwordHash },
  ]);

  // Opening stock is small; purchases below bring most of it in.
  const products = await Product.create([
    { name: 'Wireless Mouse', sku: 'ELC-001', category: 'Electronics', price: 2500, cost: 1450, quantity: 40, reorderLevel: 30 },
    { name: 'Mechanical Keyboard', sku: 'ELC-002', category: 'Electronics', price: 9500, cost: 6200, quantity: 10, reorderLevel: 15 },
    { name: '27" LED Monitor', sku: 'ELC-003', category: 'Electronics', price: 65000, cost: 52000, quantity: 6, reorderLevel: 8 },
    { name: 'USB-C Cable 1m', sku: 'ELC-004', category: 'Electronics', price: 900, cost: 380, quantity: 150, reorderLevel: 100 },
    { name: 'Ergonomic Office Chair', sku: 'FUR-001', category: 'Furniture', price: 28000, cost: 18500, quantity: 8, reorderLevel: 5 },
    { name: 'Standing Desk', sku: 'FUR-002', category: 'Furniture', price: 85000, cost: 61000, quantity: 3, reorderLevel: 4 },
    { name: 'A4 Paper (box of 5 reams)', sku: 'STA-001', category: 'Stationery', price: 4500, cost: 3400, quantity: 60, reorderLevel: 40 },
    { name: 'Ballpoint Pens (pack of 50)', sku: 'STA-002', category: 'Stationery', price: 1800, cost: 1050, quantity: 30, reorderLevel: 25 },
    { name: 'Laser Printer Toner', sku: 'STA-003', category: 'Stationery', price: 12000, cost: 8600, quantity: 12, reorderLevel: 6 },
    { name: 'Wi-Fi Router AC1200', sku: 'NET-001', category: 'Networking', price: 11500, cost: 8100, quantity: 10, reorderLevel: 6 },
  ]);
  const bySku = new Map(products.map((p) => [p.sku, p]));
  const sku = (s: string) => bySku.get(s)!;

  const contacts = await Contact.create(demoContacts);
  const customers = contacts.filter((c) => c.type === 'customer');
  const supplierFor: Record<string, string> = {
    Electronics: 'SUP-0001',
    Networking: 'SUP-0001',
    Furniture: 'SUP-0002',
    Stationery: 'SUP-0003',
  };
  const supplier = (code: string) => contacts.find((c) => c.code === code)!;

  const adminId = admin.id as string;
  const managerId = manager.id as string;
  const staffId = staff.id as string;

  // ---- History: every ~4 weeks restock, in between sell ----
  for (let week = 26; week >= 0; week--) {
    const day = week * 7;

    if (week % 4 === 2) {
      // Restock each supplier's products.
      for (const code of ['SUP-0001', 'SUP-0002', 'SUP-0003']) {
        const lines = products
          .filter((p) => supplierFor[p.category] === code)
          .map((p) => ({ product: p.id as string, quantity: Math.max(5, Math.round(p.reorderLevel * (1 + rand()))), price: p.cost }));
        const po = await createPurchaseOrder({ contact: supplier(code).id, date: daysAgo(day + 5), lines, status: 'ordered' }, managerId);
        if (week > 0) await receivePurchaseOrder(po.id, staffId, daysAgo(day + 2, 15));
      }
    }

    // 2–4 sales orders a week, more in recent months
    const ordersThisWeek = between(2, week < 10 ? 4 : 3);
    for (let i = 0; i < ordersThisWeek; i++) {
      const customer = pick(customers);
      const lineCount = between(1, 3);
      const chosen = new Set<string>();
      const lines = [];
      for (let l = 0; l < lineCount; l++) {
        const p = pick(products);
        if (chosen.has(p.sku)) continue;
        chosen.add(p.sku);
        const qty = p.price > 20000 ? between(1, 2) : between(2, 10);
        lines.push({ product: p.id as string, quantity: qty, price: p.price });
      }
      const date = daysAgo(day + between(0, 6), between(9, 17));
      if (date > new Date()) continue;
      const so = await createSalesOrder({ contact: customer.id, date, lines }, pick([adminId, managerId]));
      if (week === 0 && i === 0) continue; // leave one draft to show the flow

      try {
        const { invoice } = await confirmSalesOrder(so.id, managerId, date);
        if (week > 0 || rand() > 0.5) await deliverSalesOrder(so.id, new Date(date.getTime() + 86_400_000));

        // Most invoices get paid; newer ones are more likely to still be open.
        const age = day;
        const r = rand();
        if (age > 45 ? r < 0.92 : age > 14 ? r < 0.6 : r < 0.25) {
          await recordPayment(invoice.id, { amount: invoice.total, method: pick(['bank', 'bank', 'cash', 'cheque', 'online'] as const), date: new Date(date.getTime() + between(1, 20) * 86_400_000), reference: `TRX-${between(100000, 999999)}` }, managerId);
        } else if (r < 0.8 && age > 7) {
          await recordPayment(invoice.id, { amount: Math.round(invoice.total * 0.5), method: 'cash', date: new Date(date.getTime() + between(1, 10) * 86_400_000) }, managerId);
        }
      } catch {
        // Not enough stock or over the credit limit: leave it as a draft, like a real business would.
      }
    }
  }

  // One purchase order still on its way, one draft.
  await createPurchaseOrder({ contact: supplier('SUP-0001').id, date: daysAgo(1), expectedDate: daysAgo(-5), lines: [{ product: sku('ELC-003').id, quantity: 10, price: 51500 }, { product: sku('ELC-002').id, quantity: 20, price: 6100 }], status: 'ordered', notes: 'Urgent: monitors running low' }, managerId);
  await createPurchaseOrder({ contact: supplier('SUP-0002').id, lines: [{ product: sku('FUR-002').id, quantity: 5, price: 60000 }] }, managerId);

  console.log(
    `Seeded demo company: ${await SalesOrder.countDocuments()} sales orders, ${await Invoice.countDocuments()} invoices, ${await Payment.countDocuments()} payments, ${await PurchaseOrder.countDocuments()} purchase orders.`
  );
  console.log(`Log in as admin@demo.com, manager@demo.com or staff@demo.com with password "${DEMO_PASSWORD}"`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
