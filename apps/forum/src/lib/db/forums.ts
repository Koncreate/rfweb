import { eq, asc, sql } from "drizzle-orm";
import { type ForumDb, forums, categories, createForumDb } from "./client";

export async function getAllForums(db: ForumDb) {
  return db.query.forums.findMany({
    orderBy: [asc(forums.sortOrder), asc(forums.title)],
    with: {
      category: true,
    },
  });
}

export async function getForumsByCategorySlug(db: ForumDb, categorySlug: string) {
  return db.query.forums.findMany({
    where: eq(categories.slug, categorySlug),
    orderBy: [asc(forums.sortOrder), asc(forums.title)],
    with: {
      category: true,
    },
  });
}

export async function getForumBySlug(db: ForumDb, slug: string) {
  return db.query.forums.findFirst({
    where: eq(forums.slug, slug),
    with: {
      category: true,
    },
  });
}

export async function createForum(
  db: ForumDb,
  values: {
    categoryId: string;
    title: string;
    slug: string;
    description?: string;
  },
) {
  const forumId = crypto.randomUUID();
  await db.insert(forums).values({
    id: forumId,
    categoryId: values.categoryId,
    title: values.title,
    slug: values.slug,
    description: values.description ?? null,
  });
  return { id: forumId, slug: values.slug };
}

export async function updateForum(
  db: ForumDb,
  forumId: string,
  fields: { title?: string; description?: string },
) {
  const updates: Record<string, unknown> = {};
  if (fields.title !== undefined) updates.title = fields.title;
  if (fields.description !== undefined) updates.description = fields.description;

  await db.update(forums).set(updates).where(eq(forums.id, forumId));
}
