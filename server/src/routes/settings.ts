import { Router } from 'express';
import { z } from 'zod';
import { getSettings } from '../models/Settings';
import { requireAuth, requireRole } from '../middleware/auth';
import { audit } from '../lib/audit';

const router = Router();

// Public: the login page needs the company name, and printed invoices need the
// address. Nothing here is secret.
router.get('/', async (_req, res) => {
  const s = await getSettings();
  const { key: _k, ...rest } = s.toObject();
  res.json(rest);
});

const text = (max = 300) => z.string().trim().max(max).optional();

const settingsSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(150),
  tagline: text(),
  address: text(),
  city: text(100),
  phone: text(100),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  website: text(200),
  taxNumber: text(100),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((c) => {
      try {
        new Intl.NumberFormat('en', { style: 'currency', currency: c });
        return /^[A-Z]{3}$/.test(c);
      } catch {
        return false;
      }
    }, 'Use a 3-letter currency code, e.g. PKR, USD, AED'),
  taxRate: z.coerce.number().min(0).max(100),
  invoiceNotes: text(1000),
});

router.put('/', requireAuth, requireRole('admin'), async (req, res) => {
  const data = settingsSchema.parse(req.body);
  const s = await getSettings();
  s.set(data); // demoMode is not in the schema, so it can't be changed here
  await s.save();
  await audit(req, 'update', 'settings', s.id, 'Updated company settings');
  const { key: _k, ...rest } = s.toObject();
  res.json(rest);
});

export default router;
