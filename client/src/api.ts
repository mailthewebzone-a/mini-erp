import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true, // send the httpOnly auth cookie
});

// If any request (other than login/me) comes back 401, the session has ended:
// tell AuthProvider so it shows the login page.
api.interceptors.response.use(undefined, (err) => {
  const url: string = err?.config?.url ?? '';
  if (err?.response?.status === 401 && !url.startsWith('/auth/')) {
    window.dispatchEvent(new Event('auth:expired'));
  }
  return Promise.reject(err);
});

export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) return err.response?.data?.message ?? err.message;
  return 'Something went wrong';
}

// ---- Shared types (keep in sync with server models) ----
export type Role = 'admin' | 'manager' | 'staff';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Product {
  _id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: number;
  cost: number;
  quantity: number;
  reorderLevel: number;
  lowStock: boolean;
}

export type ContactType = 'customer' | 'supplier';

export interface Contact {
  _id: string;
  type: ContactType;
  code: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  city?: string;
  address?: string;
  taxNumber?: string;
  creditLimit: number;
  paymentTermsDays: number;
  notes?: string;
}

export interface Settings {
  companyName: string;
  tagline?: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  website?: string;
  taxNumber?: string;
  currency: string;
  taxRate: number;
  invoiceNotes?: string;
  demoMode: boolean;
}

export interface Line {
  product: string;
  name: string;
  sku: string;
  quantity: number;
  price: number;
  total: number;
  cost?: number;
}

interface Amounts {
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
}

export type OrderKind = 'purchase' | 'sales';
export type OrderStatus = 'draft' | 'ordered' | 'received' | 'confirmed' | 'delivered' | 'cancelled';

// Purchase orders and sales orders have the same shape.
export interface Order extends Amounts {
  _id: string;
  number: string;
  contact: string;
  contactName: string;
  date: string;
  expectedDate?: string;
  status: OrderStatus;
  lines: Line[];
  notes?: string;
  invoice?: { _id: string; number: string; status: InvoiceStatus };
  receivedAt?: string;
  confirmedAt?: string;
  deliveredAt?: string;
  createdBy?: { name: string };
  createdAt: string;
}

export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'void';

export interface Invoice extends Amounts {
  _id: string;
  number: string;
  salesOrder?: string;
  salesOrderNumber?: string;
  customer: string;
  customerName: string;
  billTo?: { name?: string; code?: string; address?: string; city?: string; phone?: string; email?: string; taxNumber?: string };
  date: string;
  dueDate: string;
  lines: Line[];
  amountPaid: number;
  status: InvoiceStatus;
  notes?: string;
}

export const PAYMENT_METHODS = ['cash', 'bank', 'cheque', 'card', 'online', 'other'] as const;

export interface Payment {
  _id: string;
  number: string;
  invoice: string;
  invoiceNumber: string;
  customerName: string;
  date: string;
  amount: number;
  method: (typeof PAYMENT_METHODS)[number];
  reference?: string;
  note?: string;
  createdBy?: { name: string };
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

// ---- Expenses (server/src/models/Expense.ts) ----
export const EXPENSE_CATEGORIES = ['Rent', 'Salaries', 'Utilities', 'Transport', 'Marketing', 'Office Supplies', 'Maintenance', 'Bank Charges', 'Other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  _id: string;
  number: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  paidTo?: string;
  amount: number;
  method: (typeof PAYMENT_METHODS)[number];
  reference?: string;
  payrollRun?: string;
}

// ---- HR (server/src/models/hr.ts) ----
export const DEPARTMENTS = ['Management', 'Sales', 'Accounts', 'Warehouse', 'Purchasing', 'IT', 'Admin'] as const;
export const EMPLOYEE_STATUSES = ['active', 'on_leave', 'left'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export interface Employee {
  _id: string;
  code: string;
  name: string;
  email?: string;
  phone?: string;
  cnic?: string;
  department: (typeof DEPARTMENTS)[number];
  designation: string;
  joinDate: string;
  basicSalary: number;
  allowances: number;
  bankAccount?: string;
  address?: string;
  status: EmployeeStatus;
}

export interface Payslip {
  _id: string;
  employee: string;
  code: string;
  name: string;
  department: string;
  designation: string;
  basic: number;
  allowances: number;
  bonus: number;
  deductions: number;
  net: number;
}

export interface PayrollRun {
  _id: string;
  number: string;
  period: string;
  status: 'draft' | 'paid';
  lines: Payslip[];
  total: number;
  paidAt?: string;
  method?: string;
  employees?: number;
}
