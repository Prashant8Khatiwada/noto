import { db } from '#lib/server/db/client.js';
import type { OpenLoopKind, OpenLoopStatus } from '#lib/server/generated/prisma/client.js';

type Filters = { status: OpenLoopStatus | 'ALL'; kind: OpenLoopKind | 'ALL' };

export async function listOpenLoops(userId: string, f: Filters) {
  const where = {
    userId,
    ...(f.status !== 'ALL' && { status: f.status }),
    ...(f.kind !== 'ALL' && { kind: f.kind })
  };

  const [loops, counts] = await Promise.all([
    db.openLoop.findMany({
      where,
      orderBy: [{ status: 'asc' }, { dueAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 200,
      include: { thread: { select: { title: true, slug: true } } }
    }),
    db.openLoop.groupBy({ by: ['status'], where: { userId }, _count: true })
  ]);

  const countBy: Partial<Record<OpenLoopStatus, number>> = Object.fromEntries(
    counts.map((c) => [c.status, c._count])
  );
  return {
    loops,
    counts: { OPEN: countBy.OPEN ?? 0, RESOLVED: countBy.RESOLVED ?? 0, DROPPED: countBy.DROPPED ?? 0 }
  };
}

export function threadOptions(userId: string) {
  return db.thread.findMany({
    where: { userId, status: { not: 'ARCHIVED' } },
    orderBy: { lastActivityAt: 'desc' },
    select: { id: true, title: true }
  });
}

/** Returns null if threadId is given but isn't one of this user's threads. */
export async function createLoop(
  userId: string,
  data: { title: string; kind: OpenLoopKind; threadId?: string; dueAt?: Date }
) {
  // Without this check, someone could post another user's thread id from devtools
  if (data.threadId) {
    const owns = await db.thread.count({ where: { id: data.threadId, userId } });
    if (!owns) return null;
  }

  return db.$transaction(async (tx) => {
    const loop = await tx.openLoop.create({ data: { ...data, userId } });
    if (data.threadId) {
      await tx.thread.update({ where: { id: data.threadId }, data: { lastActivityAt: new Date() } });
    }
    return loop;
  });
}

export function setLoopStatus(
  userId: string,
  id: string,
  status: OpenLoopStatus,
  resolution: string | null = null
) {
  return db.openLoop.updateMany({
    where: { id, userId },
    data: {
      status,
      resolution: status === 'OPEN' ? null : resolution,
      resolvedAt: status === 'OPEN' ? null : new Date()
    }
  });
}
