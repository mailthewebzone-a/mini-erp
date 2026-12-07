import { Schema, model } from 'mongoose';

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    unit: { type: String, default: 'pcs' },
    price: { type: Number, required: true, min: 0 }, // selling price
    cost: { type: Number, default: 0, min: 0 }, // purchase cost
    quantity: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 10, min: 0 },
    isActive: { type: Boolean, default: true }, // soft-delete flag
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

productSchema.virtual('lowStock').get(function () {
  return this.quantity <= this.reorderLevel;
});

export const Product = model('Product', productSchema);
