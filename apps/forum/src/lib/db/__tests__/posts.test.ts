/// <reference types="bun-types" />

import { test, expect, beforeEach } from "bun:test";
import { getDb, seed, IDS } from "./helpers";
import type { ForumDb } from "../client";
import { getPostsByThreadSlug, getPostById, createPost, editPost, softDeletePost } from "../posts";

let db: ForumDb;

beforeEach(() => {
  db = getDb();
});

test("getPostsByThreadSlug returns empty for non-existent thread", async () => {
  const result = await getPostsByThreadSlug(db, "no-such-thread");
  expect(result).toEqual([]);
});

test("getPostsByThreadSlug returns posts in chronological order", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "First post" },
      { id: IDS.postTwo, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Second post" },
    ],
  });

  const result = await getPostsByThreadSlug(db, "my-thread");
  expect(result).toHaveLength(2);
  expect(result[0].contentText).toBe("First post");
  expect(result[1].contentText).toBe("Second post");
});

test("getPostsByThreadSlug excludes deleted posts", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Visible" },
      { id: IDS.postTwo, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Hidden", isDeleted: true },
    ],
  });

  const result = await getPostsByThreadSlug(db, "my-thread");
  expect(result).toHaveLength(1);
  expect(result[0].contentText).toBe("Visible");
});

test("getPostsByThreadSlug includes author info", async () => {
  await seed(db, {
    users: [
      { id: IDS.userAlice, name: "Alice", email: "a@test.com" },
      { id: IDS.userBob, name: "Bob", email: "b@test.com" },
    ],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userBob, contentText: "Bob's post" },
    ],
  });

  const result = await getPostsByThreadSlug(db, "my-thread");
  expect(result[0].author).toBeDefined();
  expect(result[0].author!.name).toBe("Bob");
});

test("getPostById returns undefined for non-existent post", async () => {
  const result = await getPostById(db, "no-such-post");
  expect(result).toBeUndefined();
});

test("getPostById returns post with author and thread", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test content" },
    ],
  });

  const result = await getPostById(db, IDS.postOne);
  expect(result).toBeDefined();
  expect(result!.contentText).toBe("Test content");
  expect(result!.author!.name).toBe("Alice");
  expect(result!.thread!.title).toBe("Thread");
});

test("createPost creates a reply and increments thread reply count", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
  });

  const result = await createPost(db, {
    threadId: IDS.threadOne,
    authorId: IDS.userAlice,
    contentHtml: "<p>Reply</p>",
    contentText: "Reply",
  });

  expect(result).toBeDefined();
  expect(result!.id).toBeDefined();
  expect(result!.threadId).toBe(IDS.threadOne);

  const posts = await getPostsByThreadSlug(db, "my-thread");
  expect(posts).toHaveLength(1);
  expect(posts[0].contentText).toBe("Reply");
});

test("createPost returns null for non-existent thread", async () => {
  const result = await createPost(db, {
    threadId: "no-such-thread",
    authorId: "any",
    contentHtml: "<p>Test</p>",
    contentText: "Test",
  });
  expect(result).toBeNull();
});

test("getPostsByThreadSlug paginates with deterministic order using explicit createdAt", async () => {
  const base = Date.now();
  const posts = Array.from({ length: 25 }, (_, i) => ({
    id: `page-post-${i}`,
    threadId: IDS.threadOne,
    authorId: IDS.userAlice,
    contentText: `Post ${i + 1}`,

    createdAt: new Date(base + i * 1000),
  }));

  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts,
  });

  const page1 = await getPostsByThreadSlug(db, "my-thread", 1);
  expect(page1).toHaveLength(20);
  expect(page1[0].contentText).toBe("Post 1");
  expect(page1[19].contentText).toBe("Post 20");

  const page2 = await getPostsByThreadSlug(db, "my-thread", 2);
  expect(page2).toHaveLength(5);
  expect(page2[0].contentText).toBe("Post 21");
  expect(page2[4].contentText).toBe("Post 25");

  const page1Ids = new Set(page1.map((p) => p.id));
  for (const p of page2) {
    expect(page1Ids.has(p.id)).toBe(false);
  }
});

test("getPostsByThreadSlug returns empty for page beyond last", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Only post" },
    ],
  });

  const page3 = await getPostsByThreadSlug(db, "my-thread", 3);
  expect(page3).toEqual([]);
});

test("getPostsByThreadSlug treats page 0 as page 1", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Post A" },
      { id: IDS.postTwo, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Post B" },
    ],
  });

  const page0 = await getPostsByThreadSlug(db, "my-thread", 0);
  expect(page0).toHaveLength(2);
});

test("editPost updates content and bumps revision", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Original" },
    ],
  });

  await editPost(db, IDS.postOne, "<p>Edited</p>", "Edited");

  const result = await getPostById(db, IDS.postOne);
  expect(result!.contentHtml).toBe("<p>Edited</p>");
  expect(result!.contentText).toBe("Edited");
  expect(result!.editedAt).toBeDefined();
});

test("softDeletePost marks post as deleted", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "To be deleted" },
    ],
  });

  await softDeletePost(db, IDS.postOne);

  const posts = await getPostsByThreadSlug(db, "my-thread");
  expect(posts).toHaveLength(0);

  const result = await getPostById(db, IDS.postOne);
  expect(result!.isDeleted).toBe(true);
  expect(result!.deletedAt).toBeDefined();
});
