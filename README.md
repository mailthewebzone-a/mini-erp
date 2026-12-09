# Nexora ERP

A full-stack ERP (business management system) for a trading company: sales, purchasing, inventory, finance, HR and payroll, all in one place.
It is built with **React, TypeScript, Node.js, Express and MongoDB**.

**Live demo:** https://mini-erp-1wou.vercel.app

| Role | Email | Password | Can do |
|---|---|---|---|
| Admin | `admin@demo.com` | `demo1234` | Everything |
| Manager | `manager@demo.com` | `demo1234` | Sales, purchasing, finance, HR (no deleting, no users) |
| Staff | `staff@demo.com` | `demo1234` | Stock, delivering and receiving goods |

The demo company "Nexora Trading Co." comes with 6 months of realistic data.

---

## Features

**Sales**
- Sales orders: draft → confirmed → delivered, or cancelled.
- Confirming an order checks the customer's credit limit, reduces stock and creates the invoice, all in one database transaction.
- Invoices with due dates, overdue tracking, and a printable A4 invoice / PDF.
- Full and partial payments. A payment can never be more than the balance due.
- Customers, each with a credit limit and payment terms.

**Purchasing**
- Purchase orders: draft → ordered → received.
- Receiving goods raises stock and updates the product cost.
- Suppliers, and printable purchase orders.

**Inventory**
- Products with SKU, cost, price, reorder level and low-stock alerts.
- A full stock history: every change is recorded with its reason and user.

**Finance**
- Expenses by category (rent, utilities, transport…), with filters by month and category.
- Salaries are posted to expenses automatically when payroll is paid.
- Profit & loss: sales → cost of goods → gross profit → expenses → net profit.

**HR & Payroll**
- Employees with department, designation, salary, allowances and status (active, on leave, left).
- Monthly payroll: one click creates a payslip for every employee; you then add bonuses or deductions and pay.
- Printable payslips.

**Reports & Admin**
- Dashboard with KPIs, a 12-month sales chart, overdue invoices and low stock.
- Reports: sales vs purchases vs expenses by month, receivables ageing, top products and top customers, for any date range.
- Users and roles (Admin, Manager, Staff), company settings (currency, tax rate, invoice footer), and an activity log of who did what.

**Security**
- JWT in an httpOnly cookie, and bcrypt password hashing.
- Login lockout after 5 failed attempts.
- Every role is checked on the server, and all input is validated with zod.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router, Recharts |
| Backend | Node.js, Express 5, TypeScript, Mongoose, zod |
| Database | MongoDB Atlas (multi-document transactions) |
| Hosting | Vercel (frontend and serverless API) |

## Run it locally

You need Node.js 20+ and a free MongoDB Atlas database.

```powershell
cd server
copy .env.example .env     # add your MONGO_URI and a JWT_SECRET
npm install
npm run seed               # demo data (deletes existing data!)
npm run dev                # API on http://localhost:5000
```

```powershell
cd client
npm install
npm run dev                # http://localhost:5173
```

## Project structure

```
server/src/
  app.ts          routes are registered here
  models/         database schemas
  routes/         API endpoints (thin: validate → call service → audit)
  services/       business rules: sales, purchasing, invoices, payroll
  lib/            numbering (INV-2026-0001), audit log, helpers
  seed.ts         demo company with 6 months of history
client/src/
  pages/          one file per screen
  components/     layout, tables, modals
  api.ts          API client and shared types
```

How everything works, and how to change it: **[docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md)**.
