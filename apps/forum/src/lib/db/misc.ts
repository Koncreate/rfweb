import { eq, and } from "drizzle-orm";
import { type ForumDb, users, bookmarks, moderationLogs } from "./client";

export async function getUserById(db: ForumDb, id: string) {
  return db.query.users.findFirst({
    where: eq(users.id, id),
    columns: {
      id: true,
      name: true,
      email: true,
      image: true,
      createdAt: true,
    },
  });
}

export async function toggleBookmark(
  db: ForumDb,
  userId: string,
  threadId: string,
): Promise<boolean> {
  const existing = await db.query.bookmarks.findFirst({
    where: and(eq(bookmarks.userId, userId), eq(bookmarks.threadId, threadId)),
  });

  if (existing) {
    await db
      .delete(bookmarks)
      .where(
        and(eq(bookmarks.userId, userId), eq(bookmarks.threadId, threadId)),
      );
    return false;
  }

  await db.insert(bookmarks).values({ userId, threadId });
  return true;
}

export async function updateUserSettings(
  db: ForumDb,
  userId: string,
  fields: { name?: string; image?: string },
) {
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (fields.name !== undefined) updates.name = fields.name;
  if (fields.image !== undefined) updates.image = fields.image;

  await db.update(users).set(updates).where(eq(users.id, userId));
}

export async function insertModerationLog(
  db: ForumDb,
  values: {
    moderatorId: string;
    actionType: string;
    targetType: string;
    targetId: string;
    reason?: string;
    metadata?: string;
  },
) {
  await db.insert(moderationLogs).values({
    id: crypto.randomUUID(),
    moderatorId: values.moderatorId,
    actionType: values.actionType,
    targetType: values.targetType,
    targetId: values.targetId,
    reason: values.reason ?? null,
    metadata: values.metadata ?? null,
  });
}
