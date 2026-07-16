import { eq, and, desc, sql } from "drizzle-orm";
import { type ForumDb, notifications, PAGE_SIZE } from "./client";

export async function getNotificationsByUserId(
  db: ForumDb,
  userId: string,
  page = 1
) {
  const offset = (page - 1) * PAGE_SIZE;
  return db.query.notifications.findMany({
    where: eq(notifications.userId, userId),
    orderBy: [desc(notifications.createdAt)],
    limit: PAGE_SIZE,
    offset,
    with: {
      actor: {
        columns: { id: true, name: true, image: true },
      },
    },
  });
}

export async function getUnreadNotificationCount(
  db: ForumDb,
  userId: string
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return result[0]?.count ?? 0;
}

export async function markNotificationRead(
  db: ForumDb,
  notificationId: string,
  userId: string,
) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.id, notificationId), eq(notifications.userId, userId)),
    );
}

export async function createNotification(
  db: ForumDb,
  values: {
    userId: string;
    actorId: string;
    type: string;
    message: string;
    referenceUrl?: string;
    referenceId?: string;
  },
) {
  await db.insert(notifications).values({
    id: crypto.randomUUID(),
    userId: values.userId,
    actorId: values.actorId,
    type: values.type,
    message: values.message,
    referenceUrl: values.referenceUrl ?? null,
    referenceId: values.referenceId ?? null,
  });
}
