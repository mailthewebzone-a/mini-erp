import { Router } from 'express';
import { z } from 'zod';
import { Expense, EXPENSE_CATEGORIES } from '../models/Expense';
import { PAYMENT_METHODS } from '../models/documents';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { audit } from '../lib/audit';
import { nextNumber } from '../lib/numbering';
import { paging, pagedResult, searchRegex } from '../lib/listing';
import { round2 } from '../lib/documents';

// Mounted for admin + manager only (see app.ts).
const router = Router();

const expenseSchema = z.object({
  date: z.coerce.date(),
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(1, 'Description is required').max(300),
  paidTo: z.string().trim().max(200).optional().or(z.literal('')),
  amount: z.coerce.number().positive('Amount must be more than 0'),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  reference: z.string().trim().max(100).optional().or(z.literal('')),
});

// GET /api/expenses?category=Rent&month=2026-11&search=&page=
// Also returns the total of everything that matches (not just this page).
router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req, 20);
  const filter: Record<string, unknown> = {};
  if (req.query.category) filter.category = z.enum(EXPENSE_CATEGORIES).parse(req.query.category);
  if (req.query.month) {
    const [y, m] = z.string().regex(/^\d{4}-\d{2}$/).parse(req.query.month).split('-').map(Number);
    filter.date = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) };
  }
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ number: s }, { description: s }, { paidTo: s }, { reference: s }];

  const [items, total, sum] = await Promise.all([
    Expense.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
    Expense.countDocuments(filter),
    Expense.aggregate([{ $match: filter }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
  ]);
  res.json({ ...pagedResult(items, total, page, limit), sum: round2(sum[0]?.amount ?? 0) });
});

router.post('/', async (req, res) => {
  const data = expenseSchema.parse(req.body);
  const expense = await Expense.create({ ...data, number: await nextNumber('EXP', data.date), createdBy: req.user!.id });
  await audit(req, 'create', 'expense', expense.id, `Recorded expense ${expense.number}: ${expense.category}, ${expense.amount}`);
  res.status(201).json(expense);
});

// Salary expenses belong to a payroll run and cannot be edited here.
async function findEditable(id: string) {
  const expense = await Expense.findById(id);
  if (!expense) throw new HttpError(404, 'Expense not found');
  if (expense.payrollRun) throw new HttpError(400, 'This expense comes from payroll and cannot be changed here');
  return expense;
}

router.put('/:id', async (req, res) => {
  const expense = await findEditable(String(req.params.id));
  expense.set(expenseSchema.parse(req.body));
  await expense.save();
  await audit(req, 'update', 'expense', expense.id, `Updated expense ${expense.number}`);
  res.json(expense);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const expense = await findEditable(String(req.params.id));
  await expense.deleteOne();
  await audit(req, 'delete', 'expense', expense.id, `Deleted expense ${expense.number} (${expense.amount})`);
  res.json({ ok: true });
});

export default router;
