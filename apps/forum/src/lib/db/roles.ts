import { eq, and, sql } from "drizzle-orm";
import { type ForumDb, userRoles } from "./client";

export const ROLE_LEVELS: Record<string, number> = {
  guest: 0,
  member: 1,
  trusted: 2,
  moderator: 3,
  administrator: 4,
};

export function roleLevel(role: string): number {
  return ROLE_LEVELS[role] ?? 0;
}

export async function getUserRole(
  db: ForumDb,
  userId: string,
  forumId?: string,
): Promise<string> {
  const [globalRole, forumRole] = await Promise.all([
    db.query.userRoles.findFirst({
      where: and(eq(userRoles.userId, userId), sql`${userRoles.forumId} IS NULL`),
    }),
    forumId
      ? db.query.userRoles.findFirst({
          where: and(eq(userRoles.userId, userId), eq(userRoles.forumId, forumId)),
        })
      : Promise.resolve(undefined),
  ]);

  const globalLevel = roleLevel(globalRole?.role ?? "guest");
  const forumLevel = roleLevel(forumRole?.role ?? "guest");
  const maxLevel = Math.max(globalLevel, forumLevel);

  return (
    Object.entries(ROLE_LEVELS).find(([, level]) => level === maxLevel)?.[0] ??
    "guest"
  );
}
