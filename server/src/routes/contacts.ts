import { Router } from 'express';
import { z } from 'zod';
import { Contact, CONTACT_TYPES } from '../models/Contact';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { audit } from '../lib/audit';

// One router serves both customers and suppliers:
//   GET /api/contacts?type=customer&search=ali&page=1
//   POST /api/contacts { type: 'supplier', name: ... }
const router = Router();

const optionalText = z.string().trim().max(500).optional().or(z.literal(''));

const contactSchema = z.object({
  type: z.enum(CONTACT_TYPES),
  name: z.string().trim().min(1, 'Name is required').max(200),
  contactPerson: optionalText,
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  phone: optionalText,
  city: optionalText,
  address: optionalText,
  taxNumber: optionalText,
  creditLimit: z.coerce.number().min(0).optional(),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).optional(),
  notes: optionalText,
});

const PREFIX = { customer: 'CUS', supplier: 'SUP' } as const;

// Next code like CUS-0007. Looks at the highest existing code of that type.
async function nextCode(type: keyof typeof PREFIX) {
  const last = await Contact.findOne({ type }).sort({ code: -1 }).select('code');
  const n = last ? Number(last.code.split('-')[1]) + 1 : 1;
  return `${PREFIX[type]}-${String(n).padStart(4, '0')}`;
}

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(500, Number(req.query.limit) || 10); // pickers load up to 500
  const filter: Record<string, unknown> = { isActive: true };

  if (req.query.type) filter.type = z.enum(CONTACT_TYPES).parse(req.query.type);
  if (req.query.search) {
    const s = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: s }, { code: s }, { contactPerson: s }, { phone: s }, { city: s }];
  }

  const [items, total] = await Promise.all([
    Contact.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit),
    Contact.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

router.get('/:id', async (req, res) => {
  const contact = await Contact.findOne({ _id: req.params.id, isActive: true });
  if (!contact) throw new HttpError(404, 'Contact not found');
  res.json(contact);
});

router.post('/', requireRole('admin', 'manager'), async (req, res) => {
  const data = contactSchema.parse(req.body);
  const contact = await Contact.create({ ...data, code: await nextCode(data.type) });
  await audit(req, 'create', 'contact', contact.id, `Added ${contact.type} ${contact.name} (${contact.code})`);
  res.status(201).json(contact);
});

router.put('/:id', requireRole('admin', 'manager'), async (req, res) => {
  // type and code never change after creation
  const { type: _t, ...data } = contactSchema.partial().parse(req.body);
  const contact = await Contact.findOneAndUpdate({ _id: req.params.id, isActive: true }, data, {
    new: true,
    runValidators: true,
  });
  if (!contact) throw new HttpError(404, 'Contact not found');
  await audit(req, 'update', 'contact', contact.id, `Updated ${contact.type} ${contact.name} (${contact.code})`);
  res.json(contact);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const contact = await Contact.findByIdAndUpdate(req.params.id, { isActive: false });
  if (!contact) throw new HttpError(404, 'Contact not found');
  await audit(req, 'delete', 'contact', contact.id, `Deleted ${contact.type} ${contact.name} (${contact.code})`);
  res.json({ ok: true });
});

export default router;
