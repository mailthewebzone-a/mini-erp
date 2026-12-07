import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { connectDB } from './config/db';
import { requireAuth } from './middleware/auth';
import { errorHandler, notFound } from './middleware/error';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import dashboardRoutes from './routes/dashboard';
import contactRoutes from './routes/contacts';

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

// Everything below needs a logged-in user.
// NEW MODULE? Add one line, e.g. app.use('/api/customers', requireAuth, customerRoutes);
app.use('/api/products', requireAuth, productRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/contacts', requireAuth, contactRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
