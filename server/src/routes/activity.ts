import { Router } from 'express';
import { AuditLog } from '../models/AuditLog';
import { requireRole } from '../middleware/auth';
import { paging, pagedResult, searchRegex } from '../lib/listing';

// GET /api/activity?entity=invoice&search=INV-2026&page=1  (admins only)
const router = Router();
router.use(requireRole('admin'));

router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req, 25);
  const filter: Record<string, unknown> = {};
  if (req.query.entity) filter.entity = String(req.query.entity);
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ summary: s }, { userName: s }];
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  res.json(pagedResult(items, total, page, limit));
});

export default router;
