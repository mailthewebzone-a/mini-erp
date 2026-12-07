import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Product } from '../models/Product';
import { StockMovement } from '../models/StockMovement';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { audit } from '../lib/audit';

const router = Router();

const productSchema = z.object({
  name: z.string().min(1),
  sku: z.string().min(1),
  category: z.string().optional(),
  unit: z.string().optional(),
  price: z.coerce.number().min(0),
  cost: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().int().min(0).optional(),
  reorderLevel: z.coerce.number().int().min(0).optional(),
});

// GET /api/products?search=&page=1&limit=10&lowStock=true
router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(500, Number(req.query.limit) || 10); // pickers load up to 500
  const filter: Record<string, unknown> = { isActive: true };

  if (req.query.search) {
    const s = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(s, 'i') }, { sku: new RegExp(s, 'i') }];
  }
  if (req.query.lowStock === 'true') {
    filter.$expr = { $lte: ['$quantity', '$reorderLevel'] };
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

router.get('/:id', async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, isActive: true });
  if (!product) throw new HttpError(404, 'Product not found');
  res.json(product);
});

router.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const product = await Product.create(productSchema.parse(req.body));
  await audit(req, 'create', 'product', product.id, `Added product ${product.name} (${product.sku})`);
  res.status(201).json(product);
});

router.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  // Quantity changes only through /adjust, so every change is logged.
  const { quantity: _ignored, ...data } = productSchema.partial().parse(req.body);
  const product = await Product.findOneAndUpdate({ _id: req.params.id, isActive: true }, data, {
    new: true,
    runValidators: true,
  });
  if (!product) throw new HttpError(404, 'Product not found');
  await audit(req, 'update', 'product', product.id, `Updated product ${product.name} (${product.sku})`);
  res.json(product);
});

// Soft delete: old orders and invoices may still point at this product.
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false });
  if (!product) throw new HttpError(404, 'Product not found');
  await audit(req, 'delete', 'product', product.id, `Deleted product ${product.name} (${product.sku})`);
  res.json({ ok: true });
});

const adjustSchema = z.object({
  change: z.coerce.number().int().refine((n) => n !== 0, 'Change cannot be 0'),
  reason: z.enum(['purchase', 'sale', 'adjustment', 'return', 'damage']).default('adjustment'),
  note: z.string().optional(),
});

// POST /api/products/:id/adjust  { change: -3, reason: 'damage' }
// Uses a transaction: the product update and the movement log succeed or fail together.
router.post('/:id/adjust', async (req, res) => {
  const { change, reason, note } = adjustSchema.parse(req.body);
  const session = await mongoose.startSession();
  try {
    const updated = await session.withTransaction(async () => {
      const product = await Product.findOneAndUpdate(
        // The quantity condition stops stock going below zero, even with two requests at once.
        { _id: req.params.id, isActive: true, quantity: { $gte: change < 0 ? -change : 0 } },
        { $inc: { quantity: change } },
        { new: true, session }
      );
      if (!product) throw new HttpError(400, 'Product not found or not enough stock');
      await StockMovement.create(
        [{ product: product._id, change, reason, note, quantityAfter: product.quantity, user: req.user!.id }],
        { session }
      );
      return product;
    });
    await audit(req, 'adjust', 'product', updated.id, `Stock ${change > 0 ? '+' : ''}${change} (${reason}) for ${updated.name}, now ${updated.quantity}`);
    res.json(updated);
  } finally {
    await session.endSession();
  }
});

router.get('/:id/movements', async (req, res) => {
  const movements = await StockMovement.find({ product: req.params.id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'name');
  res.json(movements);
});

export default router;
