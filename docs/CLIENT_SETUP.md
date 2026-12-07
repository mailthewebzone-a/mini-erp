# Setting up Nexora ERP for a new client company

Each client gets **their own copy**: their own database and their own deployment.
Nothing is shared between clients, so one company can never see another's data.

## 1. Database (MongoDB Atlas)

1. In Atlas, create a new project named after the client, then a cluster (M0 free tier is fine to start; M10+ gives automatic backups).
2. Database Access: create a database user with a strong password.
3. Network Access: allow `0.0.0.0/0` (Vercel has no fixed IP).
4. Copy the connection string and put the database name in it, for example `.../acme_erp?retryWrites=true&w=majority`.

## 2. Backend (Vercel project #1)

1. Vercel → Add New → Project → import the `mini-erp` repo.
2. Root Directory: `server`, Framework Preset: **Other**.
3. Environment variables:
   - `MONGO_URI`: the client's connection string
   - `JWT_SECRET`: a new long random string, different for every client. To make one, run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   - `NODE_ENV`: `production`
   - `CLIENT_URL`: the frontend URL (fill in after step 3, then redeploy)
4. Deploy, then note the URL, for example `https://acme-erp-api.vercel.app`.

## 3. Frontend (Vercel project #2)

1. Make a branch for the client, or a copy of the repo, and edit `client/vercel.json` so that `/api/:path*` points to **this client's** backend URL.
2. Vercel → New Project → same repo or branch, Root Directory `client`, preset **Vite**.
3. Deploy. Add a custom domain if the client wants one, for example `erp.acme.com`.

## 4. Create the company and the first admin

Run this on your own computer, with `server/.env` temporarily holding the client's `MONGO_URI`:

```powershell
cd server
npm run setup-company -- --company "Acme Traders" --name "Ali Khan" --email ali@acme.com --password "StrongPass123" --currency PKR --tax 18
```

- The script refuses to run if users already exist, so it cannot overwrite a live company.
- It turns demo mode off: no demo buttons and no demo banner.
- Afterwards, put your own `.env` back. Give the admin their password privately and ask them to change it from the top bar.
- The admin then adds staff under **Admin → Users** and fills in company details under **Admin → Settings**.

**Never run `npm run seed` against a client database. It deletes everything.**

## 5. Before you sell: important notes

- **Hosting licence:** Vercel's free Hobby plan is for non-commercial use only. For paying clients, use Vercel Pro, or host the backend on Railway, Render or a VPS.
- **Backups:** free M0 clusters have no automatic backup. Use M10+, or run `mongodump` on a schedule.
- **Updates:** when you fix a bug, push to `main`. Every client project deployed from `main` updates automatically.
- **Support:** keep a list of each client's Vercel projects and Atlas project.

## Not built yet (possible paid add-ons)

- Credit notes and refunds; deleting or reversing a payment
- Sales and purchase returns
- Multiple warehouses
- Email invoices to customers
- Supplier bills and accounts payable
- Full accounting (chart of accounts, general ledger)
- HR and payroll
