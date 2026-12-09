import { Schema, model } from 'mongoose';
import { PAYMENT_METHODS } from './documents';

// Money the company spends that is not stock: rent, bills, salaries, fuel...
// Salaries are added automatically when a payroll run is paid.
export const EXPENSE_CATEGORIES = [
  'Rent',
  'Salaries',
  'Utilities',
  'Transport',
  'Marketing',
  'Office Supplies',
  'Maintenance',
  'Bank Charges',
  'Other',
] as const;

const expenseSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // EXP-2026-0001
    date: { type: Date, required: true, index: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true, index: true },
    description: { type: String, required: true, trim: true },
    paidTo: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
    reference: { type: String, trim: true },
    payrollRun: { type: Schema.Types.ObjectId, ref: 'PayrollRun' }, // set for salary expenses
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Expense = model('Expense', expenseSchema);
