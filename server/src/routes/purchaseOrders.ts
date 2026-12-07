import { Router } from 'express';
import { z } from 'zod';
import { PurchaseOrder, PO_STATUSES } from '../models/documents';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { orderInput } from '../lib/documents';
import { paging, pagedResult, searchRegex } from '../lib/listing';
import { audit } from '../lib/audit';
import {
  createPurchaseOrder,
  updatePurchaseOrder,
  markOrdered,
  receivePurchaseOrder,
  cancelPurchaseOrder,
} from '../services/purchasing';

const router = Router();
const id = (v: unknown) => String(v);

// GET /api/purchase-orders?status=ordered&search=PO-2026&page=1
router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = z.enum(PO_STATUSES).parse(req.query.status);
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ number: s }, { contactName: s }];

  const [items, total] = await Promise.all([
    PurchaseOrder.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).select('-lines'),
    PurchaseOrder.countDocuments(filter),
  ]);
  res.json(pagedResult(items, total, page, limit));
});

router.get('/:id', async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id).populate('createdBy', 'name');
  if (!po) throw new HttpError(404, 'Purchase order not found');
  res.json(po);
});

router.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const input = orderInput.extend({ status: z.enum(['draft', 'ordered']).optional() }).parse(req.body);
  const po = await createPurchaseOrder(input, req.user!.id);
  await audit(req, 'create', 'purchase-order', po.id, `Created purchase order ${po.number} for ${po.contactName}`);
  res.status(201).json(po);
});

router.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  const po = await updatePurchaseOrder(id(req.params.id), orderInput.parse(req.body));
  await audit(req, 'update', 'purchase-order', po.id, `Updated purchase order ${po.number}`);
  res.json(po);
});

router.post('/:id/order', requireRole('admin', 'manager'), async (req, res) => {
  const po = await markOrdered(id(req.params.id));
  await audit(req, 'order', 'purchase-order', po.id, `Sent purchase order ${po.number} to ${po.contactName}`);
  res.json(po);
});

// Warehouse staff can receive goods too.
router.post('/:id/receive', async (req, res) => {
  const po = await receivePurchaseOrder(id(req.params.id), req.user!.id);
  await audit(req, 'receive', 'purchase-order', po.id, `Received goods for ${po.number} (${po.lines.length} products added to stock)`);
  res.json(po);
});

router.post('/:id/cancel', requireRole('admin', 'manager'), async (req, res) => {
  const po = await cancelPurchaseOrder(id(req.params.id));
  await audit(req, 'cancel', 'purchase-order', po.id, `Cancelled purchase order ${po.number}`);
  res.json(po);
});

export default router;
