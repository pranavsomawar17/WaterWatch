import '../config/env.js';
import { PrismaClient } from '@prisma/client';

let client: PrismaClient | null = null;
let clientUrl: string | undefined;

export function getPrisma(): PrismaClient {
  const currentUrl = process.env.DATABASE_URL;
  if (!client || clientUrl !== currentUrl) {
    clientUrl = currentUrl;
    client = new PrismaClient({
      datasources: currentUrl ? { db: { url: currentUrl } } : undefined,
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const instance = getPrisma();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
