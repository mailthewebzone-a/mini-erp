import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env';

// Some ISPs' DNS can't resolve Atlas "mongodb+srv" addresses (queryTxt ETIMEOUT).
// Using public DNS servers fixes that.
dns.setServers(['8.8.8.8', '1.1.1.1']);

// On Vercel the code can run many times in the same process, so the
// connection is made once and reused instead of reconnecting on every request.
let connection: Promise<typeof mongoose> | null = null;

export function connectDB() {
  if (!connection) {
    connection = mongoose.connect(env.MONGO_URI).then((m) => {
      console.log('MongoDB connected');
      return m;
    });
    connection.catch(() => {
      connection = null; // allow a retry on the next request
    });
  }
  return connection;
}
