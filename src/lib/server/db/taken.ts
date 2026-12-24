import { Prisma } from '#lib/server/generated/prisma/client.js';

/** Whether a write failed because something with the same unique value got there first. */
export const isTaken = (e: unknown) =>
	e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
