import { Schema, model } from 'mongoose';

// Running numbers for documents: one document per prefix and year,
// e.g. { _id: 'INV-2026', seq: 41 }. See lib/numbering.ts.
const counterSchema = new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = model('Counter', counterSchema);
