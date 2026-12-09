import { Schema, model } from 'mongoose';

// ---- Employees ----
export const DEPARTMENTS = ['Management', 'Sales', 'Accounts', 'Warehouse', 'Purchasing', 'IT', 'Admin'] as const;
export const EMPLOYEE_STATUSES = ['active', 'on_leave', 'left'] as const;

const employeeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // EMP-0001
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    cnic: { type: String, trim: true }, // national ID
    department: { type: String, enum: DEPARTMENTS, required: true, index: true },
    designation: { type: String, required: true, trim: true },
    joinDate: { type: Date, required: true },
    basicSalary: { type: Number, required: true, min: 0 }, // per month
    allowances: { type: Number, default: 0, min: 0 }, // per month: transport, medical...
    bankAccount: { type: String, trim: true },
    address: { type: String, trim: true },
    status: { type: String, enum: EMPLOYEE_STATUSES, default: 'active', index: true },
    leftDate: { type: Date },
  },
  { timestamps: true }
);

export const Employee = model('Employee', employeeSchema);

// ---- Payroll: one run per month, one line (payslip) per employee ----
export const PAYROLL_STATUSES = ['draft', 'paid'] as const;

const payslipSchema = new Schema(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    code: String, // copied so old payslips stay correct if the employee changes
    name: String,
    department: String,
    designation: String,
    basic: { type: Number, required: true },
    allowances: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 }, // advances, unpaid leave, tax...
    net: { type: Number, required: true },
  },
  { _id: true }
);

const payrollRunSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // PR-2026-0001
    period: { type: String, required: true, unique: true }, // '2026-11'
    status: { type: String, enum: PAYROLL_STATUSES, default: 'draft', index: true },
    lines: [payslipSchema],
    total: { type: Number, default: 0 },
    paidAt: Date,
    method: String,
    expense: { type: Schema.Types.ObjectId, ref: 'Expense' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PayrollRun = model('PayrollRun', payrollRunSchema);
