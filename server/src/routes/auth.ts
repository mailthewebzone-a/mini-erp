import { Router, Request } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { LoginAttempt } from '../models/LoginAttempt';
import { requireAuth, signToken } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { env } from '../config/env';
import { audit } from '../lib/audit';
import { passwordRule, protectDemoAccount } from '../lib/passwords';

const router = Router();

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// The frontend forwards /api to this server through its own domain, so the
// cookie is first-party and 'lax' works. 'lax' also blocks cross-site form posts (CSRF).
const cookieOptions = {
  httpOnly: true, // JavaScript in the page cannot read the token
  secure: env.isProd, // HTTPS only in production
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 8 * 60 * 60 * 1000, // 8 hours: one work day
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(200),
  password: z.string().min(1, 'Enter your password').max(200),
});

// Used when the email doesn't exist, so the response takes the same time
// either way and attackers can't tell which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function clientIp(req: Request) {
  const forwarded = req.headers['x-vercel-forwarded-for'] ?? req.headers['x-real-ip'];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(',')[0].trim() || req.ip || 'unknown';
}

router.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const key = `${clientIp(req)}|${email}`;
  const now = new Date();

  const attempt = await LoginAttempt.findOne({ key });
  if (attempt?.lockedUntil && attempt.lockedUntil > now) {
    const minutes = Math.ceil((attempt.lockedUntil.getTime() - now.getTime()) / 60000);
    throw new HttpError(429, `Too many failed attempts. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`);
  }

  const user = await User.findOne({ email, isActive: true }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !ok) {
    const failed = await LoginAttempt.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $set: { expiresAt: new Date(now.getTime() + LOCK_MINUTES * 60000) } },
      { upsert: true, new: true }
    );
    const left = MAX_ATTEMPTS - failed.count;
    if (left <= 0) {
      await LoginAttempt.updateOne({ key }, { lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60000) });
      throw new HttpError(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
    }
    throw new HttpError(401, `Invalid email or password. ${left} attempt${left > 1 ? 's' : ''} left.`);
  }

  await LoginAttempt.deleteOne({ key });
  const payload = { id: user.id as string, name: user.name, role: user.role };
  res.cookie('token', signToken(payload), cookieOptions);
  res.json({ user: { ...payload, email: user.email } });
});

router.post('/logout', (_req, res) => {
  const { maxAge: _m, ...clearOptions } = cookieOptions;
  res.clearCookie('token', clearOptions);
  res.json({ ok: true });
});

// Any logged-in user can change their own password (current password required).
router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = z
    .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: passwordRule })
    .parse(req.body);
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) throw new HttpError(401, 'User no longer exists');
  await protectDemoAccount(user.email);
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is wrong.');
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  await audit(req, 'change-password', 'user', user.id, `${user.name} changed their password`);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new HttpError(401, 'User no longer exists');
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

export default router;
