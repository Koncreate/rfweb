import { eq, and, sql, asc } from "drizzle-orm";
import { type ForumDb, reactions } from "./client";

export async function getReactionsForPost(db: ForumDb, postId: string) {
  return db
    .select({
      emoji: reactions.emoji,
      count: sql<number>`count(*)`,
    })
    .from(reactions)
    .where(eq(reactions.postId, postId))
    .groupBy(reactions.emoji)
    .orderBy(asc(reactions.emoji));
}

export async function getUserReactionsForPost(
  db: ForumDb,
  postId: string,
  userId: string
) {
  const rows = await db
    .select({ emoji: reactions.emoji })
    .from(reactions)
    .where(and(eq(reactions.postId, postId), eq(reactions.userId, userId)));
  return new Set(rows.map((r) => r.emoji));
}

export async function toggleReaction(
  db: ForumDb,
  postId: string,
  userId: string,
  emoji: string,
): Promise<{ active: boolean }> {
  const existing = await db.query.reactions.findFirst({
    where: and(
      eq(reactions.postId, postId),
      eq(reactions.userId, userId),
      eq(reactions.emoji, emoji),
    ),
  });

  if (existing) {
    await db.delete(reactions).where(eq(reactions.id, existing.id));
    return { active: false };
  }

  await db.insert(reactions).values({
    id: crypto.randomUUID(),
    postId,
    userId,
    emoji,
  });
  return { active: true };
}
