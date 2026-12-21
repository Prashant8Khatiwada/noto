import { db } from '#lib/server/db/client.js';

// "Pick up where you left off": active threads plus every open loop
export async function getToday(userId: string) {
  const [threads, openLoops] = await Promise.all([
    db.thread.findMany({
      where: { userId, status: 'ACTIVE' },
      orderBy: { lastActivityAt: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        slug: true,
        kind: true,
        nextStep: true,
        lastActivityAt: true,
        _count: { select: { openLoops: { where: { status: 'OPEN' } } } }
      }
    }),
    db.openLoop.findMany({
      where: { userId, status: 'OPEN' },
      orderBy: { createdAt: 'asc' }, // oldest first: those have waited longest
      select: {
        id: true,
        title: true,
        kind: true,
        createdAt: true,
        thread: { select: { title: true, slug: true } }
      }
    })
  ]);
  return { threads, openLoops };
}
