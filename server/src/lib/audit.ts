import type { Request } from 'express';
import { AuditLog } from '../models/AuditLog';

// Record an action in the activity log. Never throws: a failed log entry
// must not stop the real work.
//   await audit(req, 'create', 'product', product.id, `Created product ${product.name}`);
export async function audit(req: Request | null, action: string, entity: string, entityId: unknown, summary: string) {
  try {
    await AuditLog.create({
      user: req?.user?.id,
      userName: req?.user?.name ?? 'system',
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      summary,
    });
  } catch (err) {
    console.error('Could not write audit log', err);
  }
}
