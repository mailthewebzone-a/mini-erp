import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, ROLES } from '../models/User';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { audit } from '../lib/audit';
import { passwordRule, protectDemoAccount } from '../lib/passwords';

// User management: admins only.
const router = Router();
router.use(requireRole('admin'));

const toJson = (u: InstanceType<typeof User>) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  isActive: u.isActive,
  createdAt: (u as unknown as { createdAt: Date }).createdAt,
});

router.get('/', async (_req, res) => {
  const users = await User.find().sort({ isActive: -1, name: 1 });
  res.json(users.map(toJson));
});

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  role: z.enum(ROLES),
  password: passwordRule,
});

router.post('/', async (req, res) => {
  const { password, ...data } = createSchema.parse(req.body);
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 12) });
  await audit(req, 'create', 'user', user.id, `Added user ${user.name} (${user.role})`);
  res.status(201).json(toJson(user));
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
});

router.put('/:id', async (req, res) => {
  const data = updateSchema.parse(req.body);
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  const self = user.id === req.user!.id;
  if (self && (data.role && data.role !== user.role)) throw new HttpError(400, 'You cannot change your own role.');
  if (self && data.isActive === false) throw new HttpError(400, 'You cannot deactivate your own account.');
  if (data.role !== undefined || data.isActive !== undefined) await protectDemoAccount(user.email);

  user.set(data);
  await user.save();
  const what = data.isActive === false ? 'Deactivated' : data.isActive === true ? 'Activated' : 'Updated';
  await audit(req, 'update', 'user', user.id, `${what} user ${user.name}${data.role ? ` (role: ${data.role})` : ''}`);
  res.json(toJson(user));
});

router.post('/:id/reset-password', async (req, res) => {
  const { password } = z.object({ password: passwordRule }).parse(req.body);
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  await protectDemoAccount(user.email);
  user.passwordHash = await bcrypt.hash(password, 12);
  await user.save();
  await audit(req, 'reset-password', 'user', user.id, `Reset password for ${user.name}`);
  res.json({ ok: true });
});

export default router;
