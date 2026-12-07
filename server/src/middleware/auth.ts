import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, type Role } from '../models/User';

export interface AuthUser {
  id: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser) {
  return jwt.sign({ id: user.id }, env.JWT_SECRET, { expiresIn: '8h', algorithm: 'HS256' });
}

// Checks the cookie, then loads the user from the database on every request,
// so a deactivated user or a changed role takes effect immediately.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: 'Not logged in' });

  let id: string;
  try {
    ({ id } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as { id: string });
  } catch {
    return res.status(401).json({ message: 'Session expired, please log in again' });
  }

  const user = await User.findById(id).select('name role isActive');
  if (!user || !user.isActive) return res.status(401).json({ message: 'Account is not active' });

  req.user = { id: user.id, name: user.name, role: user.role };
  next();
}

// Usage: router.delete('/:id', requireRole('admin'), handler)
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission for this action' });
    }
    next();
  };
