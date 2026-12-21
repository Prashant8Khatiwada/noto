import { db } from '#lib/server/db/client.js';
import { slugify } from '#lib/utils/slug.js';
import type { ThreadKind } from '#lib/server/generated/prisma/client.js';

export function listThreads(userId: string) {
  return db.thread.findMany({
    where: { userId, status: { not: 'ARCHIVED' } },
    orderBy: { lastActivityAt: 'desc' },
    include: { _count: { select: { entries: true, openLoops: { where: { status: 'OPEN' } } } } }
  });
}

export function getThreadBySlug(userId: string, slug: string) {
  return db.thread.findUnique({
    where: { userId_slug: { userId, slug } },
    include: {
      entries: { orderBy: { createdAt: 'desc' }, take: 50 },
      openLoops: { where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' } }
    }
  });
}

async function uniqueSlug(userId: string, title: string) {
  const base = slugify(title);
  let slug = base;
  for (let i = 2; await db.thread.findUnique({ where: { userId_slug: { userId, slug } } }); i++) {
    slug = `${base}-${i}`;
  }
  return slug;
}

export async function createThread(
  userId: string,
  data: { title: string; kind: ThreadKind; description?: string }
) {
  return db.thread.create({ data: { ...data, userId, slug: await uniqueSlug(userId, data.title) } });
}

export function updateNextStep(userId: string, threadId: string, nextStep: string | null) {
  return db.thread.updateMany({
    where: { id: threadId, userId },
    data: { nextStep, lastActivityAt: new Date() }
  });
}