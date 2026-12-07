import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env';

// Some ISPs' DNS can't resolve Atlas "mongodb+srv" addresses (queryTxt ETIMEOUT).
// Using public DNS servers fixes that.
dns.setServers(['8.8.8.8', '1.1.1.1']);

export async function connectDB() {
  await mongoose.connect(env.MONGO_URI);
  console.log('MongoDB connected');
}
