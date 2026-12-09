import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { connectDB } from './config/db';
import { requireAuth, requireRole } from './middleware/auth';
import { errorHandler, notFound } from './middleware/error';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import dashboardRoutes from './routes/dashboard';
import contactRoutes from './routes/contacts';
import settingsRoutes from './routes/settings';
import purchaseOrderRoutes from './routes/purchaseOrders';
import salesOrderRoutes from './routes/salesOrders';
import invoiceRoutes from './routes/invoices';
import reportRoutes from './routes/reports';
import userRoutes from './routes/users';
import activityRoutes from './routes/activity';
import expenseRoutes from './routes/expenses';
import hrRoutes from './routes/hr';

// The Express app, without app.listen(). Used by both
// src/index.ts (your computer) and api/index.ts (Vercel).
const app = express();

app.set('trust proxy', 1); // needed for secure cookies behind Vercel/Render
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' })); // reject oversized request bodies
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Make sure the database is connected before any route runs.
app.use(async (_req, _res, next) => {
  await connectDB();
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/settings', settingsRoutes); // GET is public, PUT checks login itself

// Everything below needs a logged-in user.
// NEW MODULE? Add one line, e.g. app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/products', requireAuth, productRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/contacts', requireAuth, contactRoutes);
app.use('/api/purchase-orders', requireAuth, purchaseOrderRoutes);
app.use('/api/sales-orders', requireAuth, salesOrderRoutes);
app.use('/api/invoices', requireAuth, invoiceRoutes);
app.use('/api/reports', requireAuth, requireRole('admin', 'manager'), reportRoutes);
app.use('/api/users', requireAuth, userRoutes);
app.use('/api/activity', requireAuth, activityRoutes);
app.use('/api/expenses', requireAuth, requireRole('admin', 'manager'), expenseRoutes);
app.use('/api/hr', requireAuth, requireRole('admin', 'manager'), hrRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
