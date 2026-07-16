

import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import type { ForumDb } from "../client";

import * as schema from "../../../db/schema";

const sqliteDb = new Database(":memory:");
sqliteDb.exec("PRAGMA journal_mode = WAL");
sqliteDb.exec("PRAGMA foreign_keys = ON");

export const TEST_PAGE_SIZE = 20;

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id                 text PRIMARY KEY,
  name               text NOT NULL,
  email              text NOT NULL UNIQUE,
  email_verified     integer NOT NULL DEFAULT 0,
  image              text,
  tier               text DEFAULT 'free',
  subscription_status text DEFAULT 'none',
  ls_customer_id     text,
  ls_subscription_id text,
  plan_name          text,
  created_at         integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
  updated_at         integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);

CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY, account_id text NOT NULL, provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY, token text NOT NULL UNIQUE, expires_at integer NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS verifications (
  id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, expires_at integer NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id          text PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  title       text NOT NULL,
  description text,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);

CREATE TABLE IF NOT EXISTS forums (
  id            text PRIMARY KEY,
  category_id   text NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  title         text NOT NULL,
  slug          text NOT NULL UNIQUE,
  description   text,
  sort_order    integer NOT NULL DEFAULT 0,
  thread_count  integer NOT NULL DEFAULT 0,
  post_count    integer NOT NULL DEFAULT 0,
  last_post_at  integer,
  last_post_id  text,
  last_thread_id text,
  is_locked     integer NOT NULL DEFAULT 0,
  created_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);

CREATE TABLE IF NOT EXISTS threads (
  id            text PRIMARY KEY,
  forum_id      text NOT NULL REFERENCES forums(id) ON DELETE CASCADE,
  author_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         text NOT NULL,
  slug          text NOT NULL UNIQUE,
  reply_count   integer NOT NULL DEFAULT 0,
  view_count    integer NOT NULL DEFAULT 0,
  is_locked     integer NOT NULL DEFAULT 0,
  is_pinned     integer NOT NULL DEFAULT 0,
  is_archived   integer NOT NULL DEFAULT 0,
  created_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
  updated_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
  last_reply_at integer
);

CREATE TABLE IF NOT EXISTS posts (
  id            text PRIMARY KEY,
  thread_id     text NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  author_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_json  text NOT NULL,
  content_html  text NOT NULL,
  content_text  text NOT NULL,
  revision      integer NOT NULL DEFAULT 1,
  is_deleted    integer NOT NULL DEFAULT 0,
  created_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
  updated_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
  edited_at     integer,
  deleted_at    integer
);

CREATE TABLE IF NOT EXISTS reactions (
  id         text PRIMARY KEY,
  post_id    text NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji      text NOT NULL,
  created_at integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);
CREATE UNIQUE INDEX IF NOT EXISTS reactions_post_user_emoji_idx
  ON reactions(post_id, user_id, emoji);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id  text NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  created_at integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);
CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_user_thread_idx
  ON bookmarks(user_id, thread_id);

CREATE TABLE IF NOT EXISTS notifications (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id      text REFERENCES users(id) ON DELETE CASCADE,
  type          text NOT NULL,
  reference_url text,
  reference_id  text,
  message       text NOT NULL,
  is_read       integer NOT NULL DEFAULT 0,
  created_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id);

CREATE TABLE IF NOT EXISTS moderation_logs (
  id            text PRIMARY KEY,
  moderator_id  text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type   text NOT NULL,
  target_type   text NOT NULL,
  target_id     text NOT NULL,
  reason        text,
  metadata      text,
  created_at    integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       text NOT NULL,
  forum_id   text REFERENCES forums(id) ON DELETE CASCADE,
  granted_by text REFERENCES users(id),
  created_at integer NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
);
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_forum_idx
  ON user_roles(user_id, forum_id);
`;

export function getDb(): ForumDb {
  sqliteDb.exec("DROP TABLE IF EXISTS user_roles");
  sqliteDb.exec("DROP TABLE IF EXISTS moderation_logs");
  sqliteDb.exec("DROP TABLE IF EXISTS notifications");
  sqliteDb.exec("DROP TABLE IF EXISTS bookmarks");
  sqliteDb.exec("DROP TABLE IF EXISTS reactions");
  sqliteDb.exec("DROP TABLE IF EXISTS posts");
  sqliteDb.exec("DROP TABLE IF EXISTS threads");
  sqliteDb.exec("DROP TABLE IF EXISTS forums");
  sqliteDb.exec("DROP TABLE IF EXISTS categories");
  sqliteDb.exec("DROP TABLE IF EXISTS accounts");
  sqliteDb.exec("DROP TABLE IF EXISTS sessions");
  sqliteDb.exec("DROP TABLE IF EXISTS verifications");
  sqliteDb.exec("DROP TABLE IF EXISTS users");
  sqliteDb.exec(CREATE_TABLES_SQL);

  const db = drizzle(sqliteDb, { schema });

  (db as any).batch = async (queries: readonly any[]) => {
    const results: any[] = [];
    for (const q of queries) {
      results.push(await q);
    }
    return results;
  };

  return db as unknown as ForumDb;
}

export async function seed(
  db: ForumDb,
  data: {
    users?: Array<{ id: string; name: string; email: string; image?: string; tier?: string }>;
    categories?: Array<{ id: string; slug: string; title: string; description?: string; sortOrder?: number; createdAt?: Date }>;
    forums?: Array<{
      id: string; categoryId: string; title: string; slug: string;
      description?: string; sortOrder?: number; isLocked?: boolean; createdAt?: Date;
    }>;
    threads?: Array<{
      id: string; forumId: string; authorId: string; title: string; slug: string;
      replyCount?: number; isPinned?: boolean; isArchived?: boolean; isLocked?: boolean;
      createdAt?: Date;
    }>;
    posts?: Array<{
      id: string; threadId: string; authorId: string;
      contentHtml?: string; contentText?: string; isDeleted?: boolean;
      createdAt?: Date;
    }>;
    reactions?: Array<{ id: string; postId: string; userId: string; emoji: string; createdAt?: Date }>;
  },
): Promise<void> {
  const { users, categories, forums, threads, posts, reactions } = data;

  if (users) {
    const stmt = db.insert(schema.users).values(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        image: u.image ?? null,
        tier: u.tier ?? "free",
      })),
    );

    await stmt;
  }

  if (categories) {
    for (const c of categories) {
      await db.insert(schema.categories).values({
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description ?? null,
        sortOrder: c.sortOrder ?? 0,
        createdAt: c.createdAt ?? new Date(),
      });
    }
  }

  if (forums) {
    for (const f of forums) {
      await db.insert(schema.forums).values({
        id: f.id,
        categoryId: f.categoryId,
        title: f.title,
        slug: f.slug,
        description: f.description ?? null,
        sortOrder: f.sortOrder ?? 0,
        isLocked: f.isLocked ?? false,
        createdAt: f.createdAt ?? new Date(),
      });
    }
  }

  if (threads) {
    for (const t of threads) {
      await db.insert(schema.threads).values({
        id: t.id,
        forumId: t.forumId,
        authorId: t.authorId,
        title: t.title,
        slug: t.slug,
        replyCount: t.replyCount ?? 0,
        isPinned: t.isPinned ?? false,
        isArchived: t.isArchived ?? false,
        isLocked: t.isLocked ?? false,
        createdAt: t.createdAt ?? new Date(),
      });
    }
  }

  if (posts) {
    for (const p of posts) {
      await db.insert(schema.posts).values({
        id: p.id,
        threadId: p.threadId,
        authorId: p.authorId,
        contentJson: JSON.stringify({ type: "root", children: [{ text: p.contentText ?? "" }] }),
        contentHtml: p.contentHtml ?? `<p>${p.contentText ?? ""}</p>`,
        contentText: p.contentText ?? "",
        isDeleted: p.isDeleted ?? false,
        createdAt: p.createdAt ?? new Date(),
      });
    }
  }

  if (reactions) {
    for (const r of reactions) {
      await db.insert(schema.reactions).values({
        id: r.id,
        postId: r.postId,
        userId: r.userId,
        emoji: r.emoji,
        createdAt: r.createdAt ?? new Date(),
      });
    }
  }
}

export const IDS = {
  userAlice: "alice-uuid",
  userBob: "bob-uuid",
  catGeneral: "cat-general-uuid",
  catSupport: "cat-support-uuid",
  forumGeneral: "forum-general-uuid",
  forumSupport: "forum-support-uuid",
  threadOne: "thread-one-uuid",
  threadTwo: "thread-two-uuid",
  postOne: "post-one-uuid",
  postTwo: "post-two-uuid",
  postThree: "post-three-uuid",
} as const;
