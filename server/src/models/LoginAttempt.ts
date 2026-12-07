import { Schema, model } from 'mongoose';

// Counts failed logins per (IP + email). Stored in MongoDB rather than memory
// because on Vercel each request can run in a different server instance.
const loginAttemptSchema = new Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  lockedUntil: { type: Date },
  // MongoDB deletes the document automatically after this time (TTL index).
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export const LoginAttempt = model('LoginAttempt', loginAttemptSchema);
