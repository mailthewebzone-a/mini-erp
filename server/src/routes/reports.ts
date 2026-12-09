import { Router } from 'express';
import { Invoice, Payment, PurchaseOrder, SalesOrder } from '../models/documents';
import { round2 } from '../lib/documents';
import { Expense } from '../models/Expense';

const router = Router();

function parseDate(value: unknown) {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// GET /api/reports/overview?from=2026-01-01&to=2026-12-31
// Default range: the last 12 months including this one.
router.get('/overview', async (req, res) => {
  const now = new Date();
  const to = parseDate(req.query.to) ?? now;
  to.setHours(23, 59, 59, 999);
  const from = parseDate(req.query.from) ?? new Date(to.getFullYear(), to.getMonth() - 11, 1);
  const inRange = { $gte: from, $lte: to };

  const [sales, collected, purchases, profit, open, monthlySales, monthlyPurchases, topProducts, topCustomers, expensesByCat, monthlyExpenses] = await Promise.all([
    Invoice.aggregate([
      { $match: { status: { $ne: 'void' }, date: inRange } },
      { $group: { _id: null, total: { $sum: '$total' }, tax: { $sum: '$tax' }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([{ $match: { date: inRange } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    PurchaseOrder.aggregate([
      { $match: { status: 'received', receivedAt: inRange } },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    // Gross profit = (selling price − cost at the time of sale) × quantity, before tax.
    SalesOrder.aggregate([
      { $match: { status: { $in: ['confirmed', 'delivered'] }, confirmedAt: inRange } },
      { $unwind: '$lines' },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$lines.total' },
          cost: { $sum: { $multiply: ['$lines.quantity', { $ifNull: ['$lines.cost', 0] }] } },
        },
      },
    ]),
    // Open invoices are not limited to the range: money owed is owed whenever it started.
    Invoice.find({ status: { $in: ['unpaid', 'partial'] } }).select('total amountPaid dueDate'),
    Invoice.aggregate([
      { $match: { status: { $ne: 'void' }, date: inRange } },
      { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' } }, total: { $sum: '$total' } } },
    ]),
    PurchaseOrder.aggregate([
      { $match: { status: 'received', receivedAt: inRange } },
      { $group: { _id: { y: { $year: '$receivedAt' }, m: { $month: '$receivedAt' } }, total: { $sum: '$total' } } },
    ]),
    SalesOrder.aggregate([
      { $match: { status: { $in: ['confirmed', 'delivered'] }, confirmedAt: inRange } },
      { $unwind: '$lines' },
      { $group: { _id: '$lines.product', name: { $first: '$lines.name' }, sku: { $first: '$lines.sku' }, quantity: { $sum: '$lines.quantity' }, revenue: { $sum: '$lines.total' } } },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Invoice.aggregate([
      { $match: { status: { $ne: 'void' }, date: inRange } },
      { $group: { _id: '$customer', name: { $first: '$customerName' }, total: { $sum: '$total' }, invoices: { $sum: 1 }, due: { $sum: { $subtract: ['$total', '$amountPaid'] } } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
    ]),
    Expense.aggregate([
      { $match: { date: inRange } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
    ]),
    Expense.aggregate([
      { $match: { date: inRange } },
      { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' } }, total: { $sum: '$amount' } } },
    ]),
  ]);

  // Receivables and ageing: how long has the money been overdue?
  const aging = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
  let receivables = 0;
  let overdue = 0;
  let overdueCount = 0;
  for (const inv of open) {
    const due = inv.total - inv.amountPaid;
    receivables += due;
    const daysLate = Math.floor((now.getTime() - inv.dueDate.getTime()) / 86_400_000);
    if (daysLate <= 0) aging.current += due;
    else {
      overdue += due;
      overdueCount++;
      if (daysLate <= 30) aging.d1_30 += due;
      else if (daysLate <= 60) aging.d31_60 += due;
      else if (daysLate <= 90) aging.d61_90 += due;
      else aging.d90plus += due;
    }
  }

  // One entry per month in the range, even months with no sales.
  const salesByMonth = new Map(monthlySales.map((r) => [`${r._id.y}-${String(r._id.m).padStart(2, '0')}`, r.total]));
  const purchasesByMonth = new Map(monthlyPurchases.map((r) => [`${r._id.y}-${String(r._id.m).padStart(2, '0')}`, r.total]));
  const expensesByMonth = new Map(monthlyExpenses.map((r) => [`${r._id.y}-${String(r._id.m).padStart(2, '0')}`, r.total]));
  const monthly: { month: string; sales: number; purchases: number; expenses: number }[] = [];
  for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to && monthly.length < 36; d.setMonth(d.getMonth() + 1)) {
    const key = monthKey(d);
    monthly.push({ month: key, sales: round2(salesByMonth.get(key) ?? 0), purchases: round2(purchasesByMonth.get(key) ?? 0), expenses: round2(expensesByMonth.get(key) ?? 0) });
  }

  const revenue = profit[0]?.revenue ?? 0;
  const grossProfit = revenue - (profit[0]?.cost ?? 0);
  // Net profit = gross profit − operating expenses (rent, salaries, bills...)
  const expenses = expensesByCat.reduce((s, e) => s + e.total, 0);
  const netProfit = grossProfit - expenses;

  res.json({
    range: { from, to },
    kpis: {
      sales: round2(sales[0]?.total ?? 0),
      salesTax: round2(sales[0]?.tax ?? 0),
      invoices: sales[0]?.count ?? 0,
      collected: round2(collected[0]?.total ?? 0),
      purchases: round2(purchases[0]?.total ?? 0),
      grossProfit: round2(grossProfit),
      margin: revenue ? round2((grossProfit / revenue) * 100) : 0,
      expenses: round2(expenses),
      netProfit: round2(netProfit),
      netMargin: revenue ? round2((netProfit / revenue) * 100) : 0,
      receivables: round2(receivables),
      overdue: round2(overdue),
      overdueCount,
    },
    monthly,
    aging: Object.fromEntries(Object.entries(aging).map(([k, v]) => [k, round2(v)])),
    expensesByCategory: expensesByCat.map((e) => ({ category: e._id, total: round2(e.total) })),
    topProducts: topProducts.map((p) => ({ name: p.name, sku: p.sku, quantity: p.quantity, revenue: round2(p.revenue) })),
    topCustomers: topCustomers.map((c) => ({ id: c._id, name: c.name, total: round2(c.total), invoices: c.invoices, due: round2(c.due) })),
  });
});

export default router;
