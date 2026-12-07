import { Router } from 'express';
import { z } from 'zod';
import { Invoice, Payment, PAYMENT_METHODS } from '../models/documents';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { objectId } from '../lib/documents';
import { paging, pagedResult, searchRegex } from '../lib/listing';
import { audit } from '../lib/audit';
import { recordPayment } from '../services/invoices';

const router = Router();

// GET /api/invoices?status=open|overdue|unpaid|partial|paid|void&customer=<id>&search=
router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter: Record<string, unknown> = {};
  const status = req.query.status ? String(req.query.status) : '';
  if (status === 'open') filter.status = { $in: ['unpaid', 'partial'] };
  else if (status === 'overdue') {
    filter.status = { $in: ['unpaid', 'partial'] };
    filter.dueDate = { $lt: new Date() };
  } else if (status) filter.status = z.enum(['unpaid', 'partial', 'paid', 'void']).parse(status);
  if (req.query.customer) filter.customer = objectId.parse(req.query.customer);
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ number: s }, { customerName: s }, { salesOrderNumber: s }];

  const [items, total] = await Promise.all([
    Invoice.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).select('-lines -billTo'),
    Invoice.countDocuments(filter),
  ]);
  res.json(pagedResult(items, total, page, limit));
});

// GET /api/invoices/payments/list: all payments received (newest first)
router.get('/payments/list', async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter: Record<string, unknown> = {};
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ number: s }, { customerName: s }, { invoiceNumber: s }, { reference: s }];
  const [items, total] = await Promise.all([
    Payment.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);
  res.json(pagedResult(items, total, page, limit));
});

router.get('/:id', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) throw new HttpError(404, 'Invoice not found');
  const payments = await Payment.find({ invoice: invoice._id }).sort({ date: 1 }).populate('createdBy', 'name');
  res.json({ invoice, payments });
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be more than 0'),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  date: z.coerce.date().optional(),
  reference: z.string().trim().max(200).optional(),
  note: z.string().trim().max(1000).optional(),
});

router.post('/:id/payments', requireRole('admin', 'manager'), async (req, res) => {
  const { invoice, payment } = await recordPayment(String(req.params.id), paymentSchema.parse(req.body), req.user!.id);
  await audit(req, 'payment', 'invoice', invoice.id, `Received ${payment.amount.toLocaleString()} (${payment.method}) for ${invoice.number}, ${payment.number}`);
  res.status(201).json({ invoice, payment });
});

export default router;
