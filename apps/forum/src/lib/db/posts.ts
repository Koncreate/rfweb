import { eq, and, sql, asc } from "drizzle-orm";
import { type ForumDb, posts, threads, forums, PAGE_SIZE } from "./client";

export async function getPostsByThreadSlug(db: ForumDb, threadSlug: string, page = 1) {
  const offset = (page - 1) * PAGE_SIZE;
  const thread = await db.query.threads.findFirst({
    where: eq(threads.slug, threadSlug),
    columns: { id: true },
  });
  if (!thread) return [];

  return db.query.posts.findMany({
    where: and(eq(posts.threadId, thread.id), eq(posts.isDeleted, false)),
    orderBy: [asc(posts.createdAt)],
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

export async function getPostById(db: ForumDb, id: string) {
  return db.query.posts.findFirst({
    where: eq(posts.id, id),
    with: {
      author: { columns: { id: true, name: true, image: true } },
      thread: {
        columns: { id: true, title: true, slug: true, forumId: true, isLocked: true },
      },
    },
  });
}

export async function createPost(
  db: ForumDb,
  values: {
    threadId: string;
    authorId: string;
    contentHtml: string;
    contentText: string;
    contentJson?: string;
  },
) {
  const { threadId, authorId, contentHtml, contentText, contentJson } = values;
  const postId = crypto.randomUUID();
  const now = new Date();

  const thread = await db.query.threads.findFirst({
    where: eq(threads.id, threadId),
    columns: { id: true, forumId: true },
  });
  if (!thread) return null;

  await db.batch([
    db.insert(posts).values({
      id: postId,
      threadId,
      authorId,
      contentJson: contentJson || JSON.stringify({
        type: "root",
        children: [{ text: contentText }],
      }),
      contentHtml,
      contentText,
    }),
    db
      .update(threads)
      .set({
        replyCount: sql`${threads.replyCount} + 1`,
        lastReplyAt: now,
        updatedAt: now,
      })
      .where(eq(threads.id, threadId)),
    db
      .update(forums)
      .set({
        postCount: sql`${forums.postCount} + 1`,
        lastPostAt: now,
        lastPostId: postId,
        lastThreadId: threadId,
      })
      .where(eq(forums.id, thread.forumId)),
  ] as const);

  return { id: postId, threadId };
}

export async function editPost(
  db: ForumDb,
  postId: string,
  contentHtml: string,
  contentText: string,
) {
  const now = new Date();
  await db
    .update(posts)
    .set({
      contentHtml,
      contentText,
      contentJson: JSON.stringify({
        type: "root",
        children: [{ text: contentText }],
      }),
      editedAt: now,
      updatedAt: now,
      revision: sql`${posts.revision} + 1`,
    })
    .where(eq(posts.id, postId));
}

export async function softDeletePost(db: ForumDb, postId: string) {
  const now = new Date();
  await db
    .update(posts)
    .set({
      isDeleted: true,
      deletedAt: now,
      updatedAt: now,
    })
    .where(eq(posts.id, postId));
}
