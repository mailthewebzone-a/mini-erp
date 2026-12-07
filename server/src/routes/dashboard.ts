import { Router } from 'express';
import { Product } from '../models/Product';
import { StockMovement } from '../models/StockMovement';

const router = Router();

router.get('/summary', async (_req, res) => {
  const [totals] = await Product.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        totalUnits: { $sum: '$quantity' },
        stockValue: { $sum: { $multiply: ['$quantity', '$cost'] } },
        lowStockCount: { $sum: { $cond: [{ $lte: ['$quantity', '$reorderLevel'] }, 1, 0] } },
      },
    },
  ]);

  const byCategory = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', units: { $sum: '$quantity' } } },
    { $sort: { units: -1 } },
  ]);

  const recentMovements = await StockMovement.find()
    .sort({ createdAt: -1 })
    .limit(8)
    .populate('product', 'name sku')
    .populate('user', 'name');

  res.json({
    totals: totals ?? { totalProducts: 0, totalUnits: 0, stockValue: 0, lowStockCount: 0 },
    byCategory: byCategory.map((c) => ({ category: c._id, units: c.units })),
    recentMovements,
  });
});

export default router;
