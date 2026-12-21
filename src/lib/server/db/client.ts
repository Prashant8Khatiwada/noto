import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '#lib/server/generated/prisma/client.js';
import { DATABASE_URL } from '$app/env/private';

const g = globalThis as unknown as { prisma?: PrismaClient };

export const db =
	g.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

if (process.env.NODE_ENV !== 'production') g.prisma = db;
