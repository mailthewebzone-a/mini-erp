import { Schema, model } from 'mongoose';

// Purchase orders, sales orders, invoices and payments live in this one file
// because they share the "line" shape and refer to each other.

// One product row on an order or invoice. Name, SKU and price are COPIED from
// the product when the document is made, so later product changes never alter
// an old document.
const lineSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 }, // purchase: unit cost, sales: unit selling price
    total: { type: Number, required: true, min: 0 }, // quantity × price
    cost: { type: Number, min: 0 }, // sales only: product cost at confirmation, for profit reports
  },
  { _id: false }
);

const amounts = {
  subtotal: { type: Number, required: true, min: 0 },
  taxRate: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
};

// ---------- Purchase order: buying from a supplier ----------
export const PO_STATUSES = ['draft', 'ordered', 'received', 'cancelled'] as const;

const purchaseOrderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // PO-2026-0001
    contact: { type: Schema.Types.ObjectId, ref: 'Contact', required: true }, // the supplier
    contactName: { type: String, required: true },
    date: { type: Date, required: true },
    expectedDate: { type: Date },
    status: { type: String, enum: PO_STATUSES, default: 'draft', index: true },
    lines: { type: [lineSchema], required: true },
    ...amounts,
    notes: { type: String, trim: true },
    receivedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PurchaseOrder = model('PurchaseOrder', purchaseOrderSchema);

// ---------- Sales order: selling to a customer ----------
export const SO_STATUSES = ['draft', 'confirmed', 'delivered', 'cancelled'] as const;

const salesOrderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // SO-2026-0001
    contact: { type: Schema.Types.ObjectId, ref: 'Contact', required: true }, // the customer
    contactName: { type: String, required: true },
    date: { type: Date, required: true },
    status: { type: String, enum: SO_STATUSES, default: 'draft', index: true },
    lines: { type: [lineSchema], required: true },
    ...amounts,
    notes: { type: String, trim: true },
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice' }, // set when confirmed
    confirmedAt: { type: Date },
    deliveredAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const SalesOrder = model('SalesOrder', salesOrderSchema);

// ---------- Invoice: what the customer owes ----------
export const INVOICE_STATUSES = ['unpaid', 'partial', 'paid', 'void'] as const;

const invoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // INV-2026-0001
    salesOrder: { type: Schema.Types.ObjectId, ref: 'SalesOrder' },
    salesOrderNumber: { type: String },
    customer: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    customerName: { type: String, required: true },
    // Copy of the customer's details on the day of the invoice (printed on it).
    billTo: {
      name: String,
      code: String,
      address: String,
      city: String,
      phone: String,
      email: String,
      taxNumber: String,
    },
    date: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    lines: { type: [lineSchema], required: true },
    ...amounts,
    amountPaid: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: INVOICE_STATUSES, default: 'unpaid', index: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

invoiceSchema.index({ customer: 1, status: 1 });

export const Invoice = model('Invoice', invoiceSchema);

// ---------- Payment: money received against an invoice ----------
export const PAYMENT_METHODS = ['cash', 'bank', 'cheque', 'card', 'online', 'other'] as const;

const paymentSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // PAY-2026-0001
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    customer: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    customerName: { type: String, required: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
    reference: { type: String, trim: true }, // cheque no., bank transaction id...
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Payment = model('Payment', paymentSchema);
