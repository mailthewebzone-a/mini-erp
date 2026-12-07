// Payments against invoices.
//   unpaid ──part payment──▶ partial ──rest──▶ paid
import { Invoice, Payment, PAYMENT_METHODS } from '../models/documents';
import { HttpError } from '../middleware/error';
import { nextNumber } from '../lib/numbering';
import { inTransaction, round2 } from '../lib/documents';

export interface PaymentInput {
  amount: number;
  method?: (typeof PAYMENT_METHODS)[number];
  date?: Date;
  reference?: string;
  note?: string;
}

export async function recordPayment(invoiceId: string, input: PaymentInput, userId: string) {
  return inTransaction(async (session) => {
    const invoice = await Invoice.findById(invoiceId).session(session);
    if (!invoice) throw new HttpError(404, 'Invoice not found');
    if (invoice.status === 'void') throw new HttpError(400, 'This invoice is void.');
    if (invoice.status === 'paid') throw new HttpError(400, 'This invoice is already fully paid.');

    const amount = round2(input.amount);
    const balance = round2(invoice.total - invoice.amountPaid);
    if (amount <= 0) throw new HttpError(400, 'Amount must be more than 0.');
    if (amount > balance) throw new HttpError(400, `Amount is more than the balance due (${balance.toLocaleString()}).`);

    const date = input.date ?? new Date();
    const [payment] = await Payment.create(
      [
        {
          number: await nextNumber('PAY', date, session),
          invoice: invoice._id,
          invoiceNumber: invoice.number,
          customer: invoice.customer,
          customerName: invoice.customerName,
          date,
          amount,
          method: input.method ?? 'cash',
          reference: input.reference,
          note: input.note,
          createdBy: userId,
        },
      ],
      { session }
    );

    invoice.amountPaid = round2(invoice.amountPaid + amount);
    invoice.status = invoice.amountPaid >= invoice.total ? 'paid' : 'partial';
    await invoice.save({ session });
    return { invoice, payment };
  });
}
