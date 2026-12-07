// Sets up a NEW CLIENT's empty database: company settings + first admin user.
// No demo data, demo mode off. Safe: refuses to run if users already exist.
//
//   npm run setup-company -- --company "Ali Traders" --name "Ali Raza" --email ali@alitraders.pk --password "Strong123" --currency PKR --tax 18
//
// See docs/CLIENT_SETUP.md for the whole process.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { User } from './models/User';
import { getSettings } from './models/Settings';
import { passwordRule } from './lib/passwords';

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const company = arg('company');
  const name = arg('name');
  const email = arg('email')?.toLowerCase();
  const password = arg('password');
  if (!company || !name || !email || !password) {
    console.error('Usage: npm run setup-company -- --company "Company" --name "Owner" --email owner@company.com --password "Strong123" [--currency PKR] [--tax 18]');
    process.exit(1);
  }
  const check = passwordRule.safeParse(password);
  if (!check.success) {
    console.error(check.error.issues[0].message);
    process.exit(1);
  }

  await connectDB();
  if ((await User.countDocuments()) > 0) {
    console.error('This database already has users. Setup is only for a new, empty database. Nothing was changed.');
    await mongoose.disconnect();
    process.exit(1);
  }

  const settings = await getSettings();
  settings.set({ companyName: company, currency: (arg('currency') ?? 'PKR').toUpperCase(), taxRate: Number(arg('tax') ?? 0), demoMode: false });
  await settings.save();
  await User.create({ name, email, role: 'admin', passwordHash: await bcrypt.hash(password, 12) });

  console.log(`Done. ${company} is ready. Log in as ${email} and finish the company details under Settings.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
