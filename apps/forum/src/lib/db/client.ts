import { drizzle } from "drizzle-orm/d1";
import {
  categories,
  forums,
  threads,
  posts,
  users,
  reactions,
  notifications,
  bookmarks,
  moderationLogs,
  userRoles,
  categoriesRelations,
  forumsRelations,
  threadsRelations,
  postsRelations,
  reactionsRelations,
  bookmarksRelations,
  notificationsRelations,
  moderationLogsRelations,
  userRolesRelations,
} from "../../db/schema";

export type ForumDb = ReturnType<typeof createForumDb>;

export function createForumDb(db: D1Database) {
  return drizzle(db, {
    schema: {
      categories,
      forums,
      threads,
      posts,
      users,
      reactions,
      notifications,
      bookmarks,
      moderationLogs,
      userRoles,
      categoriesRelations,
      forumsRelations,
      threadsRelations,
      postsRelations,
      reactionsRelations,
      bookmarksRelations,
      notificationsRelations,
      moderationLogsRelations,
      userRolesRelations,
    },
  });
}

export const PAGE_SIZE = 20;

export {
  categories,
  forums,
  threads,
  posts,
  users,
  reactions,
  notifications,
  bookmarks,
  moderationLogs,
  userRoles,
};
