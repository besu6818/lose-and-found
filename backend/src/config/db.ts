import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri);
  const name = mongoose.connection.name;
  const host = mongoose.connection.host;
  const port = mongoose.connection.port;
  // eslint-disable-next-line no-console
  console.log(`[db] MongoDB connected: ${host}:${port}/${name}`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function getConnectionState(): string {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] ?? 'unknown';
}
