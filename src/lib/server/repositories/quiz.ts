import {
	asAsked,
	passed,
	progressSchema,
	QUIZ_POINTS,
	readQuiz,
	type Progress,
	type Question,
	type StopQuiz
} from '#lib/quiz.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { record } from '#lib/server/repositories/activity.js';

// The quiz of a stop. The questions belong to the road, with their answers, which only the
// editor gets; who walks it, the owner too, is told an answer once they gave theirs. What each
// did with them is theirs alone (QuizResult).

type Tx = Prisma.TransactionClient;
const readProgress = (json: unknown): Progress => progressSchema.safeParse(json).data ?? {};
const onRoadOf = (userId: string): Prisma.RoadmapWhereInput => ({
	OR: [{ userId }, { walkers: { some: { userId } } }]
});

/** Whole, by stop: for the editor and for publishing. */
export async function quizzesIn(userId: string, roadmapId: string) {
	const rows = await db.roadNode.findMany({
		where: { roadmapId, parentId: null, roadmap: { userId } },
		select: { id: true, quiz: true, quizMust: true }
	});
	return Object.fromEntries(
		rows
			.map((r) => [r.id, { must: r.quizMust, questions: readQuiz(r.quiz) }] as const)
			.filter(([, q]) => q.questions.length)
	);
}
export type Quizzes = Record<string, { must: boolean; questions: Question[] }>;

/** The stops of a road that have one, and how far this person is with it. */
export async function quizzesOn(
	userId: string,
	roadmapId: string,
	tx: Tx = db
): Promise<StopQuiz[]> {
	const rows = await tx.roadNode.findMany({
		where: { roadmapId, parentId: null },
		orderBy: { position: 'asc' },
		select: {
			id: true,
			quiz: true,
			quizMust: true,
			quizResults: { where: { userId }, select: { answers: true, points: true, passedAt: true } }
		}
	});
	return rows.flatMap((r) => {
		const quiz = readQuiz(r.quiz);
		if (!quiz.length) return [];
		const mine = r.quizResults.at(0);
		const done = readProgress(mine?.answers);
		return {
			nodeId: r.id,
			must: r.quizMust,
			count: quiz.length,
			got: quiz.filter((q) => done[q.id]?.got).length,
			passed: !!mine?.passedAt,
			points: mine?.points ?? 0
		};
	});
}

/** Whether a line waits behind a quiz that has to be answered. */
export async function isLocked(tx: Tx, userId: string, nodeId: string): Promise<boolean> {
	let node = await tx.roadNode.findUnique({ where: { id: nodeId } });
	while (node?.parentId) node = await tx.roadNode.findUnique({ where: { id: node.parentId } });
	if (!node) return false;
	const before = await tx.roadNode.findMany({
		where: {
			roadmapId: node.roadmapId,
			parentId: null,
			position: { lt: node.position },
			quizMust: true,
			// dropped in the project, it isn't on the road
			NOT: { item: { status: 'DROPPED' } },
			quizResults: { none: { userId, passedAt: { not: null } } }
		},
		select: { quiz: true }
	});
	return before.some((n) => readQuiz(n.quiz).length > 0);
}

const nodeSelect = {
	id: true,
	title: true,
	roadmapId: true,
	quiz: true,
	quizMust: true,
	roadmap: { select: { userId: true, threadId: true, thread: { select: { title: true } } } }
} as const;

/** A stop's quiz to answer, for someone who's on its road. */
export async function quizFor(userId: string, nodeId: string) {
	const node = await db.roadNode.findFirst({
		where: { id: nodeId, parentId: null, roadmap: onRoadOf(userId) },
		select: {
			...nodeSelect,
			quizResults: { where: { userId } }
		}
	});
	const quiz = readQuiz(node?.quiz);
	if (!node || !quiz.length) return null;
	const mine = node.quizResults.at(0);
	const done = readProgress(mine?.answers);
	return {
		id: node.id,
		stop: node.title,
		must: node.quizMust,
		passed: !!mine?.passedAt,
		locked: await isLocked(db, userId, nodeId),
		questions: quiz.map((q) => asAsked(q, done))
	};
}
export type QuizToTake = NonNullable<Awaited<ReturnType<typeof quizFor>>>;

/** `pick`: one of the options. `said`: an answer in words. `got`: how they judge their own. */
export type Answering =
	| { question: string; pick: number }
	| { question: string; said: string }
	| { question: string; got: boolean };

export async function answer(userId: string, nodeId: string, a: Answering) {
	return db.$transaction(async (tx) => {
		const node = await tx.roadNode.findFirst({
			where: { id: nodeId, parentId: null, roadmap: onRoadOf(userId) },
			select: nodeSelect
		});
		const quiz = readQuiz(node?.quiz);
		const q = quiz.find((x) => x.id === a.question);
		if (!node || !q) return 'missing' as const;
		if (await isLocked(tx, userId, nodeId)) return 'locked' as const;
		const key = { userId_nodeId: { userId, nodeId } };
		await tx.quizResult.upsert({
			where: key,
			create: { userId, nodeId, roadmapId: node.roadmapId },
			update: {}
		});
		// one at a time, so two quick answers don't undo each other
		await tx.$queryRaw`select id from "QuizResult" where "userId" = ${userId}::uuid and "nodeId" = ${nodeId}::uuid for update`;
		const row = await tx.quizResult.findUniqueOrThrow({ where: key });
		const done = readProgress(row.answers);
		const was = done[q.id];
		if ('pick' in a) {
			if (q.kind !== 'PICK') return 'missing' as const;
			// a wrong one is only that: nothing is written down, and one can try again
			if (a.pick !== q.right)
				return { right: false, passed: !!row.passedAt, now: false, question: asAsked(q, done) };
			done[q.id] = { got: true };
		} else if (q.kind !== 'OPEN') return 'missing' as const;
		else if ('said' in a) done[q.id] = { said: a.said, got: !!was?.got };
		// what the answer is has to be seen first, and for that one has to write one
		else if (!was?.said) return 'missing' as const;
		else done[q.id] = { ...was, got: a.got };

		const now = !row.passedAt && passed(quiz, done);
		await tx.quizResult.update({
			where: key,
			data: { answers: done, ...(now && { passedAt: new Date(), points: QUIZ_POINTS }) }
		});
		if (now)
			await record(tx, userId, {
				what: 'roadmap',
				did: 'answered',
				title: node.title,
				// the project of somebody else is not theirs to see
				threadId: node.roadmap.userId === userId ? node.roadmap.threadId : null,
				place: node.roadmap.thread.title,
				refId: nodeId
			});
		return {
			right: !!done[q.id].got,
			passed: now || !!row.passedAt,
			/** with this one */
			now,
			question: asAsked(q, done)
		};
	});
}
