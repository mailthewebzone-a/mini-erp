import type { ClientSession } from 'mongoose';
import { Counter } from '../models/Counter';

// Next document number, e.g. nextNumber('INV') -> 'INV-2026-0042'.
// $inc is atomic, so two users saving at the same moment never get the same number.
// Numbering restarts at 0001 every year.
export async function nextNumber(prefix: 'PO' | 'SO' | 'INV' | 'PAY' | 'EXP' | 'PR', at = new Date(), session?: ClientSession) {
  const year = at.getFullYear();
  const counter = await Counter.findOneAndUpdate(
    { _id: `${prefix}-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, session }
  );
  return `${prefix}-${year}-${String(counter.seq).padStart(4, '0')}`;
}
