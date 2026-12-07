import { Schema, model } from 'mongoose';

// Customers and suppliers have almost the same fields, so they share one
// collection and are told apart by `type`. Sales orders will point to a
// customer contact, purchase orders to a supplier contact.
export const CONTACT_TYPES = ['customer', 'supplier'] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

const contactSchema = new Schema(
  {
    type: { type: String, enum: CONTACT_TYPES, required: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // e.g. CUS-0001
    name: { type: String, required: true, trim: true }, // business name
    contactPerson: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    city: { type: String, trim: true },
    address: { type: String, trim: true },
    taxNumber: { type: String, trim: true }, // NTN / GST number
    creditLimit: { type: Number, default: 0, min: 0 }, // customers: max unpaid amount allowed
    paymentTermsDays: { type: Number, default: 0, min: 0 }, // e.g. 30 = pay within 30 days
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true }, // soft-delete flag
  },
  { timestamps: true }
);

export const Contact = model('Contact', contactSchema);
