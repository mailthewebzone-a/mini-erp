# Nexora ERP (MERN + TypeScript)

A small ERP (business management) system: React + Vite frontend, Node + Express API, MongoDB database.
It has login with roles (Admin, Manager, Staff), a dashboard and an Inventory module with a stock audit trail.

**Live demo: https://mini-erp-1wou.vercel.app** (click a demo account on the login page)

**Developers: start with [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md).** It explains the business flow, how a request travels through the code, and how to change each module.

## 1. Run it on your computer

**You need:** Node.js 20 or newer, and a free MongoDB Atlas database (https://www.mongodb.com/atlas).
Use Atlas rather than a plain local MongoDB: stock changes use *transactions*, and those need Atlas (or a local replica set).

```powershell
# Backend
cd server
copy .env.example .env      # then open .env and paste your Atlas connection string and a JWT secret
npm install
npm run seed                # creates demo users and products (deletes existing data!)
npm run dev                 # API on http://localhost:5000
```

```powershell
# Frontend (in a second terminal)
cd client
npm install
npm run dev                 # open http://localhost:5173
```

Demo logins (password `demo1234`): `admin@demo.com`, `manager@demo.com`, `staff@demo.com`.
The login page also has one-click demo buttons.

## 2. How the code is organised

```
server/src/
  index.ts            app setup, list of routes          <- register new modules here
  config/             env variables, database connection
  models/             Mongoose schemas (one file per collection)
  routes/             API endpoints (one file per module)
  middleware/auth.ts  requireAuth, requireRole('admin', ...)
  middleware/error.ts one place that turns errors into JSON responses
  seed.ts             demo data

client/src/
  api.ts              axios instance + shared TypeScript types
  auth.tsx            logged-in user, login/logout, can('admin')
  App.tsx             page routes                         <- register new pages here
  components/Layout   sidebar + header                    <- add sidebar links here
  pages/              one file per screen
```

**Rules this project follows** (keep following them as you add modules):
1. Validate every request body with **zod** before saving.
2. Check roles on the **server** with `requireRole`. The `can()` checks in React only hide buttons.
3. **Never hard-delete** business records; set `isActive: false`. Old invoices still need them.
4. Anything that changes **money or stock** in more than one collection runs in a **transaction**.
5. Change stock only through movements, so every change is logged (`StockMovement`).
6. When saving an order, **copy** the product name and price into the order line. Prices change later; old invoices must not.

## 3. How to add a new module (example: Customers)

**Backend**
1. `server/src/models/Customer.ts`: copy `Product.ts`, change the fields (name, email, phone, address, isActive).
2. `server/src/routes/customers.ts`: copy `routes/products.ts`, keep list/get/create/update/delete, drop `/adjust`.
3. In `server/src/index.ts` add:
   `app.use('/api/customers', requireAuth, customerRoutes);`
4. Add a few customers to `seed.ts`.

**Frontend**
1. Add a `Customer` type to `client/src/api.ts`.
2. `client/src/pages/Customers.tsx`: copy `Products.tsx`, change the columns and form fields.
3. In `App.tsx` add `<Route path="customers" element={<Customers />} />`.
4. In `components/Layout.tsx` remove `soon: true` from the Customers link.

## 4. Suggested roadmap (in this order)

| # | Module | What to build | What it shows recruiters |
|---|---|---|---|
| 1 | Customers | CRUD like above | You can repeat a pattern cleanly |
| 2 | **Sales orders** | Order with line items (embedded), status draft → confirmed → delivered. Confirming lowers stock with `reason: 'sale'` **in one transaction** | Transactions, business rules |
| 3 | Invoices | Created from a confirmed order, invoice number like `INV-2026-0001` (use a `Counter` collection), PDF download with `pdfkit` | Real-world document flow |
| 4 | Suppliers + Purchase orders | Mirror of sales: receiving a PO raises stock with `reason: 'purchase'` | |
| 5 | Dashboard v2 | Sales per month line chart, top products, unpaid invoices | Aggregation pipelines |
| 6 | Users page | Admin can add users and change roles | Admin features |
| 7 | HR / Accounting | Employees + attendance, or a simple income/expense ledger | |

Build 3–4 of these **well** rather than all of them half-done.

## 5. Polishing for the portfolio

- Screenshots or a GIF at the top of this README, and the live demo link.
- Dark mode, toast notifications instead of `alert()`, loading skeletons.
- Tests: `vitest` + `supertest` for the API (start with login and stock adjust).
- Rate-limit `/api/auth/login` (`express-rate-limit`).
- A daily job that re-runs `npm run seed` on the demo database so visitors always see clean data.

## 6. Deploying for free

**Current setup: everything on Vercel (no card needed).**
- Backend: Vercel project with Root Directory `server`, preset *Other*, env vars `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`. Entry point is `server/api/index.ts`.
- Frontend: Vercel project with Root Directory `client`, preset *Vite*, no env vars.
  `client/vercel.json` forwards `/api/*` to the backend URL, so the login cookie works on one domain.
  If the backend URL changes, update it in `client/vercel.json`.

The Render steps below are an alternative.

1. **Database:** MongoDB Atlas free cluster. In *Network Access* allow `0.0.0.0/0` (needed for Render).
2. **API on Render** (Web Service, root directory `server`):
   build `npm install && npm run build`, start `npm start`.
   Environment: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL=https://your-app.vercel.app`.
3. **Frontend on Vercel** (root directory `client`): set `VITE_API_URL=https://your-api.onrender.com/api`.
   `client/vercel.json` is already there so refreshing a page like `/products` works.
4. Run the seed once against the production database.

Note: the free Render plan sleeps after inactivity, so the first request can take ~30 seconds. Mention that on your portfolio page.

## 7. Using Git while you build

```powershell
git init
git add .
git commit -m "Starter: auth, roles, inventory"
```
Make a small commit after each feature ("Add customers module"). A clean history looks good on GitHub.
Never commit `.env` (it is already in `.gitignore`).
