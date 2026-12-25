import mongoose from 'mongoose';

export async function connectDatabase() {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI in server/.env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
}
