import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '#lib/server/generated/prisma/client.js';
import { DATABASE_URL } from '$app/env/private';

const g = globalThis as unknown as { prisma?: PrismaClient };

// one client across hot reloads; `prisma generate` makes a new class, and then a
// client of the old one no longer knows the schema, so it's replaced
const kept = g.prisma instanceof PrismaClient ? g.prisma : undefined;
if (!kept) void g.prisma?.$disconnect();

export const db =
	kept ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

if (process.env.NODE_ENV !== 'production') g.prisma = db;
