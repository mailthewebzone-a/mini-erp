// Fills the database with demo users and products. Run: npm run seed
// WARNING: deletes existing users, products and stock movements first.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { User } from './models/User';
import { Product } from './models/Product';
import { StockMovement } from './models/StockMovement';
import { Contact } from './models/Contact';
import { demoContacts } from './seed-contacts';

const DEMO_PASSWORD = 'demo1234';

async function seed() {
  await connectDB();
  await Promise.all([User.deleteMany({}), Product.deleteMany({}), StockMovement.deleteMany({}), Contact.deleteMany({})]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await User.create([
    { name: 'Admin User', email: 'admin@demo.com', role: 'admin', passwordHash },
    { name: 'Maria Manager', email: 'manager@demo.com', role: 'manager', passwordHash },
    { name: 'Sam Staff', email: 'staff@demo.com', role: 'staff', passwordHash },
  ]);

  await Product.create([
    { name: 'Wireless Mouse', sku: 'ELC-001', category: 'Electronics', price: 25, cost: 12, quantity: 140, reorderLevel: 30 },
    { name: 'Mechanical Keyboard', sku: 'ELC-002', category: 'Electronics', price: 89, cost: 45, quantity: 8, reorderLevel: 15 },
    { name: '27" Monitor', sku: 'ELC-003', category: 'Electronics', price: 249, cost: 170, quantity: 22, reorderLevel: 10 },
    { name: 'USB-C Cable', sku: 'ELC-004', category: 'Electronics', price: 9, cost: 2, quantity: 520, reorderLevel: 100 },
    { name: 'Office Chair', sku: 'FUR-001', category: 'Furniture', price: 180, cost: 95, quantity: 12, reorderLevel: 5 },
    { name: 'Standing Desk', sku: 'FUR-002', category: 'Furniture', price: 420, cost: 260, quantity: 3, reorderLevel: 4 },
    { name: 'A4 Paper (box)', sku: 'STA-001', category: 'Stationery', price: 30, cost: 18, quantity: 75, reorderLevel: 20 },
    { name: 'Ballpoint Pens (50)', sku: 'STA-002', category: 'Stationery', price: 12, cost: 5, quantity: 9, reorderLevel: 25 },
    { name: 'Printer Toner', sku: 'STA-003', category: 'Stationery', price: 65, cost: 38, quantity: 18, reorderLevel: 6 },
  ]);

  await Contact.create(demoContacts);

  console.log(`Seeded. Log in as admin@demo.com, manager@demo.com or staff@demo.com with password "${DEMO_PASSWORD}"`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
