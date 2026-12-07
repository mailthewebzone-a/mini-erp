import { Schema, model } from 'mongoose';

// Every stock change is recorded here, so a product's quantity
// can always be explained (audit trail).
const stockMovementSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    change: { type: Number, required: true }, // +10 received, -3 sold, etc.
    quantityAfter: { type: Number, required: true },
    reason: {
      type: String,
      enum: ['purchase', 'sale', 'adjustment', 'return', 'damage'],
      default: 'adjustment',
    },
    note: { type: String, trim: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const StockMovement = model('StockMovement', stockMovementSchema);
