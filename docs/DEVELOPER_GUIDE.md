# Nexora ERP: Developer Guide

Read this before changing the code. Each module adds its own section at the end.

## The business this ERP is for

A wholesale/distribution company: it buys goods from **suppliers**, keeps them in a
warehouse, and sells them to **customers** (shops, offices, schools).

```
Supplier ──Purchase Order──▶ stock goes UP
                                  │
                          Products & Stock
                                  │
Customer ◀──Sales Order── stock goes DOWN ──▶ Invoice ──▶ Payment
                                  │
                          Dashboard & Reports
```

| Module | Status |
|---|---|
| Login, roles, security | ✅ done |
| Products & Stock | ✅ done |
| Customers & Suppliers | ✅ done |
| Purchase Orders | next |
| Sales Orders | planned |
| Invoices & Payments | planned |
| Reports | planned |
| Users & Settings | planned |

## How one request travels (learn this once)

Example: the Customers page loads its list.

1. **Page** `client/src/pages/Contacts.tsx` calls
   `api.get('/contacts', { params: { type: 'customer' } })` inside `useQuery`.
2. **api.ts** sends it to `/api/contacts?type=customer` with the login cookie.
   On your computer Vite forwards `/api` to `localhost:5000`; on Vercel,
   `client/vercel.json` forwards it to the backend project.
3. **app.ts** on the server: `app.use('/api/contacts', requireAuth, contactRoutes)`.
   `requireAuth` reads the cookie and puts the user in `req.user`.
4. **routes/contacts.ts** checks the input with **zod**, queries MongoDB with the
   **Contact** model, and returns JSON.
5. Any error thrown goes to **middleware/error.ts**, which turns it into
   `{ message: "..." }` with the right status code. The page shows that message.

## Roles

| Role | Can do |
|---|---|
| admin | everything, including delete |
| manager | add and edit, no delete |
| staff | view, and adjust stock |

Enforced on the server with `requireRole('admin', 'manager')` on a route.
In React, `can('admin')` only hides buttons; never rely on it for security.

## Rules to keep following

1. Validate every request body with zod.
2. Check roles on the server.
3. Never hard-delete business records: set `isActive: false`.
4. Changes to stock or money across collections run in a transaction.
5. Stock changes only through `StockMovement`, so there is always a history.
6. Orders copy product name and price into their lines (prices change later).

---

## Module: Customers & Suppliers

**Files**

| File | Purpose |
|---|---|
| `server/src/models/Contact.ts` | One collection for both; `type` is `customer` or `supplier` |
| `server/src/routes/contacts.ts` | List/search, get, create, update, soft delete |
| `server/src/seed-contacts.ts` | Demo customers and suppliers |
| `client/src/pages/Contacts.tsx` | One page used twice: `<Contacts type="customer" />` and `type="supplier"` |
| `client/src/lib/format.ts` | `money()`: every amount on screen uses it |

**Why one model instead of two?** The fields are 90% the same. One model and one
page means a bug fixed once is fixed for both. The few differences are handled with
`type === 'customer' ? ... : ...`.

**Codes** like `CUS-0001` are made by `nextCode()` in `routes/contacts.ts`: it finds the
highest existing code of that type and adds one. Codes never change, even if the
name does, so later documents (orders, invoices) can show them safely.

### Common changes

**Add a new field (example: WhatsApp number)**
1. `models/Contact.ts`: add `whatsapp: { type: String, trim: true },`
2. `routes/contacts.ts`: add `whatsapp: optionalText,` to `contactSchema`
3. `client/src/api.ts`: add `whatsapp?: string;` to `interface Contact`
4. `pages/Contacts.tsx`: add `whatsapp: ''` in `emptyForm()` and
   `{field('whatsapp', 'WhatsApp')}` in the form. Add a column if you want it in the table.

TypeScript will show a red error in any place you forgot. That is your checklist.

**Change who can add or edit**
In `routes/contacts.ts` change `requireRole('admin', 'manager')`, and in
`Contacts.tsx` change the matching `can('admin', 'manager')`.

**Change the currency**
`client/src/lib/format.ts` → `CURRENCY = 'PKR'`. (A Settings page will do this later.)

**Add another contact type (example: transporter)**
Add it to `CONTACT_TYPES` and `PREFIX` in the server, to `ContactType` and `labels`
in the client, then add a route in `App.tsx` and a sidebar link in `Layout.tsx`.

### Test it by hand
1. Log in as Manager → Customers → Add customer → save. A new code appears.
2. Log in as Staff → no Add or Edit buttons.
3. Log in as Admin → delete it → it disappears but stays in MongoDB with `isActive: false`.

## Modules: Purchasing, Sales, Invoices, Payments

The business logic lives in `server/src/services/`. Routes stay thin: they validate the input, call a service, and write an audit entry.

| Flow | Service function | What it does (in one transaction) |
|---|---|---|
| PO draft → ordered | `purchasing.markOrdered` | Status change only |
| PO → received | `purchasing.receivePurchaseOrder` | Stock goes up, product cost is updated, StockMovement rows are written |
| SO draft → confirmed | `sales.confirmSalesOrder` | Checks the credit limit, reduces stock (fails if not enough), records the cost per line, creates the invoice (due date = date + payment terms) |
| SO → delivered | `sales.deliver` | Status change only |
| SO cancel | `sales.cancel` | If it was confirmed: stock goes back and the invoice is voided (blocked if the invoice has payments) |
| Payment | `invoices.recordPayment` | Cannot pay more than the balance; invoice becomes partial or paid |

- Numbers such as `SO-2026-0001` come from `lib/numbering.ts` (atomic counter per prefix and year).
- Every important action calls `audit(...)`, and shows up under **Admin → Activity Log**.
- Reports (`routes/reports.ts`) are MongoDB aggregations over invoices, payments and purchase orders. Gross profit = invoiced sales − cost of the lines sold.
- Settings is a single document (`getSettings()`). Currency only changes how money is *displayed* (`client/src/lib/format.ts`).

## Admin features

- **Users** (`routes/users.ts`, admin only): add users, change roles, deactivate, reset passwords. You cannot demote or deactivate yourself.

## Module: Finance (Expenses)

- Model `server/src/models/Expense.ts`, routes `server/src/routes/expenses.ts`, page `client/src/pages/Expenses.tsx`.
- Only admins and managers can use it (`requireRole` in `app.ts`); only an admin can delete.
- An expense with `payrollRun` set was created by payroll. It is locked: change the payroll instead.
- Reports use expenses for **net profit = gross profit − expenses**. The Profit & loss card is in `Reports.tsx`.
- **New category?** Add it to `EXPENSE_CATEGORIES` in both `server/src/models/Expense.ts` and `client/src/api.ts`.

## Module: HR & Payroll

- Models are in `server/src/models/hr.ts` (Employee, PayrollRun). Routes are in `server/src/routes/hr.ts` under `/api/hr/...`, and the logic is in `server/src/services/payroll.ts`.
- Flow:
  1. **Prepare** a month (`createPayrollRun`): one payslip per employee who is not `left` and had joined by month end. Salary is copied into the payslip.
  2. **Edit** bonus and deductions while it is a draft (`updatePayslips`).
  3. **Pay** (admin only, `payPayrollRun`): in one transaction the run becomes `paid` and a "Salaries" expense is created.
- One payroll per month (unique `period`). A paid run cannot be changed or deleted.
- Pages: `client/src/pages/Employees.tsx`, and `client/src/pages/Payroll.tsx` (list, single run view, printable payslips).
- **Ideas to add next:** attendance and leave requests, loans and advances deducted automatically, income tax slabs.
