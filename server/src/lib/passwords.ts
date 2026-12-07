import { z } from 'zod';
import { getSettings } from '../models/Settings';
import { HttpError } from '../middleware/error';

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

// In demo mode anyone can log in as the demo accounts, so nobody may change
// their passwords or disable them (that would break the demo for everyone).
export async function protectDemoAccount(email: string) {
  if (email.endsWith('@demo.com') && (await getSettings()).demoMode) {
    throw new HttpError(403, 'Demo accounts cannot be changed in the live demo.');
  }
}
