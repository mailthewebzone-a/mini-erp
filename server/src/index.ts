// Starts the API on your computer (npm run dev / npm start).
// On Vercel, api/index.ts is used instead.
import app from './app';
import { env } from './config/env';
import { connectDB } from './config/db';

connectDB()
  .then(() => app.listen(env.PORT, () => console.log(`API running on http://localhost:${env.PORT}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
