import mongoose from 'mongoose';
import env from './env';

export const connectDB = async (): Promise<typeof mongoose> => {
  const conn = await mongoose.connect(env.MONGODB_URL);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

export const disconnectDB = async (): Promise<void> => {
  await mongoose.connection.close();
};

export default connectDB;
