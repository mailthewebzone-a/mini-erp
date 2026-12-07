import { Router } from 'express';
import { z } from 'zod';
import { SalesOrder, SO_STATUSES } from '../models/documents';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { orderInput } from '../lib/documents';
import { paging, pagedResult, searchRegex } from '../lib/listing';
import { audit } from '../lib/audit';
import { createSalesOrder, updateSalesOrder, confirmSalesOrder, deliverSalesOrder, cancelSalesOrder } from '../services/sales';

const router = Router();
const id = (v: unknown) => String(v);

router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = z.enum(SO_STATUSES).parse(req.query.status);
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ number: s }, { contactName: s }];

  const [items, total] = await Promise.all([
    SalesOrder.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).select('-lines'),
    SalesOrder.countDocuments(filter),
  ]);
  res.json(pagedResult(items, total, page, limit));
});

router.get('/:id', async (req, res) => {
  const so = await SalesOrder.findById(req.params.id).populate('createdBy', 'name').populate('invoice', 'number status');
  if (!so) throw new HttpError(404, 'Sales order not found');
  res.json(so);
});

router.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const so = await createSalesOrder(orderInput.parse(req.body), req.user!.id);
  await audit(req, 'create', 'sales-order', so.id, `Created sales order ${so.number} for ${so.contactName}`);
  res.status(201).json(so);
});

router.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  const so = await updateSalesOrder(id(req.params.id), orderInput.parse(req.body));
  await audit(req, 'update', 'sales-order', so.id, `Updated sales order ${so.number}`);
  res.json(so);
});

router.post('/:id/confirm', requireRole('admin', 'manager'), async (req, res) => {
  const { order, invoice } = await confirmSalesOrder(id(req.params.id), req.user!.id);
  await audit(req, 'confirm', 'sales-order', order.id, `Confirmed ${order.number}: stock reduced and invoice ${invoice.number} created`);
  res.json({ order, invoice });
});

// Warehouse staff mark deliveries.
router.post('/:id/deliver', async (req, res) => {
  const so = await deliverSalesOrder(id(req.params.id));
  await audit(req, 'deliver', 'sales-order', so.id, `Delivered ${so.number} to ${so.contactName}`);
  res.json(so);
});

router.post('/:id/cancel', requireRole('admin', 'manager'), async (req, res) => {
  const so = await cancelSalesOrder(id(req.params.id), req.user!.id);
  await audit(req, 'cancel', 'sales-order', so.id, `Cancelled sales order ${so.number}`);
  res.json(so);
});

export default router;
