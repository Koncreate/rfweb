import { eq, and, desc, sql } from "drizzle-orm";
import { type ForumDb, threads, posts } from "./client";

export type ThreadSearchRow = {
  id: string;
  title: string;
  slug: string;
  replyCount: number;
  createdAt: Date;
  lastReplyAt: Date | null;
  author: { id: string; name: string } | null;
  forum: { id: string; title: string; slug: string } | null;
  isArchived: boolean;
};

export type PostSearchRow = {
  id: string;
  contentText: string;
  createdAt: Date;
  isDeleted: boolean;
  author: { id: string; name: string } | null;
  thread: { id: string; title: string; slug: string } | null;
};

export async function searchThreads(
  db: ForumDb,
  query: string,
  limit = 10
): Promise<ThreadSearchRow[]> {
  const ftsQuery = escapeFtsQuery(query);
  if (!ftsQuery) return [];

  try {
    const raw = await db.run(sql`
      SELECT t.id, t.title, t.slug, t.reply_count, t.created_at, t.last_reply_at,
             u.id AS author_id, u.name AS author_name,
             f.id AS forum_id, f.title AS forum_title, f.slug AS forum_slug
      FROM threads_fts
      JOIN threads t ON t.id = threads_fts.thread_id
      LEFT JOIN users u ON u.id = t.author_id
      LEFT JOIN forums f ON f.id = t.forum_id
      WHERE threads_fts MATCH ${ftsQuery}
        AND t.is_archived = 0
      ORDER BY bm25(threads_fts)
      LIMIT ${limit}
    `);

    return (raw.results ?? []).map((r: any) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      replyCount: r.reply_count,
      createdAt: new Date(r.created_at),
      lastReplyAt: r.last_reply_at ? new Date(r.last_reply_at) : null,
      author: { id: r.author_id, name: r.author_name },
      forum: { id: r.forum_id, title: r.forum_title, slug: r.forum_slug },
      isArchived: false,
    }));
  } catch {
    return searchThreadsLegacy(db, query, limit);
  }
}

export async function searchPosts(
  db: ForumDb,
  query: string,
  limit = 10
): Promise<PostSearchRow[]> {
  const ftsQuery = escapeFtsQuery(query);
  if (!ftsQuery) return [];

  try {
    const raw = await db.run(sql`
      SELECT p.id, p.content_text, p.created_at,
             u.id AS author_id, u.name AS author_name,
             t.id AS thread_id, t.title AS thread_title, t.slug AS thread_slug
      FROM posts_fts
      JOIN posts p ON p.id = posts_fts.post_id
      LEFT JOIN users u ON u.id = p.author_id
      LEFT JOIN threads t ON t.id = p.thread_id
      WHERE posts_fts MATCH ${ftsQuery}
        AND p.is_deleted = 0
        AND t.is_archived = 0
      ORDER BY bm25(posts_fts)
      LIMIT ${limit}
    `);

    return (raw.results ?? []).map((r: any) => ({
      id: r.id,
      contentText: r.content_text,
      createdAt: new Date(r.created_at),
      isDeleted: false,
      author: { id: r.author_id, name: r.author_name },
      thread: { id: r.thread_id, title: r.thread_title, slug: r.thread_slug },
    }));
  } catch {
    return searchPostsLegacy(db, query, limit);
  }
}

export async function searchThreadsLegacy(
  db: ForumDb,
  query: string,
  limit = 10
): Promise<ThreadSearchRow[]> {
  const pattern = `%${query}%`;
  return db.query.threads.findMany({
    where: and(sql`${threads.title} LIKE ${pattern}`, eq(threads.isArchived, false)),
    limit,
    orderBy: [desc(threads.lastReplyAt)],
    with: {
      author: { columns: { id: true, name: true } },
      forum: { columns: { id: true, title: true, slug: true } },
    },
  }) as unknown as ThreadSearchRow[];
}

export async function searchPostsLegacy(
  db: ForumDb,
  query: string,
  limit = 10
): Promise<PostSearchRow[]> {
  const pattern = `%${query}%`;
  return db.query.posts.findMany({
    where: and(sql`${posts.contentText} LIKE ${pattern}`, eq(posts.isDeleted, false)),
    limit,
    orderBy: [desc(posts.createdAt)],
    with: {
      author: { columns: { id: true, name: true } },
      thread: { columns: { id: true, title: true, slug: true } },
    },
  }) as unknown as PostSearchRow[];
}

function escapeFtsQuery(input: string): string {
  const sanitized = input
    .replace(/["*()^\-+{}~:!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sanitized) return '';

  const terms = sanitized.split(/\s+/).filter(Boolean);
  return terms.map((t) => `"${t}"*`).join(' AND ');
}
