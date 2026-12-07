import { Schema, model } from 'mongoose';

// "Who did what, when": one entry per important action. See lib/audit.ts.
const auditLogSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    userName: { type: String, default: 'system' },
    action: { type: String, required: true }, // create, update, delete, receive, confirm, payment, login...
    entity: { type: String, required: true, index: true }, // product, contact, purchase-order...
    entityId: { type: String },
    summary: { type: String, required: true }, // human-readable sentence
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = model('AuditLog', auditLogSchema);
