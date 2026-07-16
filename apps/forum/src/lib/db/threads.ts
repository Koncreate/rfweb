import { eq, desc, and, sql } from "drizzle-orm";
import { type ForumDb, threads, forums, posts, PAGE_SIZE } from "./client";

export async function getThreadsByForumSlug(db: ForumDb, forumSlug: string, page = 1) {
  const offset = (page - 1) * PAGE_SIZE;
  const forum = await db.query.forums.findFirst({
    where: eq(forums.slug, forumSlug),
    columns: { id: true },
  });
  if (!forum) return [];

  return db.query.threads.findMany({
    where: and(eq(threads.forumId, forum.id), eq(threads.isArchived, false)),
    orderBy: [desc(threads.isPinned), desc(threads.lastReplyAt), desc(threads.createdAt)],
    limit: PAGE_SIZE,
    offset,
    with: {
      author: {
        columns: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  });
}

export async function getThreadBySlug(db: ForumDb, slug: string) {
  return db.query.threads.findFirst({
    where: eq(threads.slug, slug),
    with: {
      author: {
        columns: {
          id: true,
          name: true,
          image: true,
        },
      },
      forum: true,
    },
  });
}

export async function getThreadById(db: ForumDb, id: string) {
  return db.query.threads.findFirst({
    where: eq(threads.id, id),
    with: {
      author: { columns: { id: true, name: true, image: true } },
      forum: { columns: { id: true, title: true, slug: true, isLocked: true } },
    },
  });
}

export async function createThread(
  db: ForumDb,
  values: {
    id: string;
    forumId: string;
    authorId: string;
    title: string;
    slug: string;
    contentHtml: string;
    contentText: string;
    contentJson?: string;
  }
) {
  const { id, forumId, authorId, title, slug, contentHtml, contentText, contentJson } = values;
  const postId = crypto.randomUUID();
  const now = new Date();

  await db.batch([
    db.insert(threads).values({
      id,
      forumId,
      authorId,
      title,
      slug,
      lastReplyAt: now,
    }),
    db.insert(posts).values({
      id: postId,
      threadId: id,
      authorId,
      contentJson: contentJson || JSON.stringify({ type: "root", children: [{ text: contentText }] }),
      contentHtml,
      contentText,
    }),
    db.update(forums)
      .set({
        threadCount: sql`${forums.threadCount} + 1`,
        postCount: sql`${forums.postCount} + 1`,
        lastPostAt: now,
        lastPostId: postId,
        lastThreadId: id,
      })
      .where(eq(forums.id, forumId)),
  ] as const);

  return { id, slug, postId };
}

export async function createThreadWithUniqueSlug(
  db: ForumDb,
  values: {
    id: string;
    forumId: string;
    authorId: string;
    title: string;
    contentHtml: string;
    contentText: string;
    contentJson?: string;
  },
  maxAttempts = 3
): Promise<string | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const slug = generateThreadSlug(values.title, attempt);
    const existing = await db.query.threads.findFirst({
      where: eq(threads.slug, slug),
      columns: { id: true },
    });
    if (existing) continue;

    try {
      await createThread(db, {
        ...values,
        slug,
      });
      return slug;
    } catch (err) {
      console.error("createThreadWithUniqueSlug error:", err);
      return null;
    }
  }
  return null;
}

function generateThreadSlug(title: string, attempt = 0): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = attempt > 0 ? `${crypto.randomUUID().slice(0, 8)}-${attempt}` : crypto.randomUUID().slice(0, 8);
  return `${base}-${suffix}`;
}

export async function updateThreadFields(
  db: ForumDb,
  threadId: string,
  fields: {
    title?: string;
    isLocked?: boolean;
    isPinned?: boolean;
    isArchived?: boolean;
  },
) {
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (fields.title !== undefined) updates.title = fields.title;
  if (fields.isLocked !== undefined) updates.isLocked = fields.isLocked;
  if (fields.isPinned !== undefined) updates.isPinned = fields.isPinned;
  if (fields.isArchived !== undefined) updates.isArchived = fields.isArchived;

  await db.update(threads).set(updates).where(eq(threads.id, threadId));
}

export async function moveThread(
  db: ForumDb,
  threadId: string,
  newForumId: string,
): Promise<boolean> {
  const thread = await db.query.threads.findFirst({
    where: eq(threads.id, threadId),
    columns: { id: true, forumId: true, replyCount: true },
  });
  if (!thread) return false;

  const postCount = thread.replyCount + 1;
  const now = new Date();

  await db.batch([
    db
      .update(threads)
      .set({ forumId: newForumId, updatedAt: now })
      .where(eq(threads.id, threadId)),
    db
      .update(forums)
      .set({
        threadCount: sql`MAX(${forums.threadCount} - 1, 0)`,
        postCount: sql`MAX(${forums.postCount} - ${postCount}, 0)`,
      })
      .where(eq(forums.id, thread.forumId)),
    db
      .update(forums)
      .set({
        threadCount: sql`${forums.threadCount} + 1`,
        postCount: sql`${forums.postCount} + ${postCount}`,
        lastPostAt: now,
        lastThreadId: threadId,
      })
      .where(eq(forums.id, newForumId)),
  ] as const);

  return true;
}
