import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { requireAuth, signToken } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { env } from '../config/env';

const router = Router();

const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  // Frontend and API on different domains in production need 'none'
  sameSite: (env.isProd ? 'none' : 'lax') as 'none' | 'lax',
  maxAge: 24 * 60 * 60 * 1000,
};

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  const payload = { id: user.id as string, name: user.name, role: user.role };
  res.cookie('token', signToken(payload), cookieOptions);
  res.json({ user: { ...payload, email: user.email } });
});

router.post('/logout', (_req, res) => {
  const { maxAge: _m, ...clearOptions } = cookieOptions;
  res.clearCookie('token', clearOptions);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user || !user.isActive) throw new HttpError(401, 'User no longer exists');
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

export default router;
