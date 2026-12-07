import { Schema, model } from 'mongoose';

// Company settings. There is exactly one document (key: 'main').
// Each client company has its own database, so this is "their" company.
const settingsSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    companyName: { type: String, default: 'My Company', trim: true },
    tagline: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true },
    website: { type: String, trim: true },
    taxNumber: { type: String, trim: true }, // NTN / GST registration
    currency: { type: String, default: 'PKR', uppercase: true }, // ISO code: PKR, USD, AED...
    taxRate: { type: Number, default: 0, min: 0, max: 100 }, // default sales tax %, e.g. 18
    invoiceNotes: { type: String, trim: true }, // printed at the bottom of invoices
    // Demo mode shows the one-click demo logins and protects the demo accounts.
    // Only scripts change it (seed turns it on, setup-company turns it off).
    demoMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Settings = model('Settings', settingsSchema);

export async function getSettings() {
  return Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true });
}
