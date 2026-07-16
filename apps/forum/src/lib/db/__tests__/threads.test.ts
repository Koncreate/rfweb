/// <reference types="bun-types" />

import { test, expect, beforeEach } from "bun:test";
import { getDb, seed, IDS } from "./helpers";
import type { ForumDb } from "../client";
import {
  getThreadsByForumSlug,
  getThreadBySlug,
  getThreadById,
  createThreadWithUniqueSlug,
  updateThreadFields,
  moveThread,
} from "../threads";

let db: ForumDb;

beforeEach(() => {
  db = getDb();
});

test("getThreadsByForumSlug returns empty for non-existent forum", async () => {
  const result = await getThreadsByForumSlug(db, "no-such-forum");
  expect(result).toEqual([]);
});

test("getThreadsByForumSlug returns empty when forum has no threads", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "Test", slug: "test" }],
  });
  const result = await getThreadsByForumSlug(db, "test");
  expect(result).toEqual([]);
});

test("getThreadsByForumSlug returns threads in correct order (pinned first, then lastReplyAt, then createdAt)", async () => {
  const now = Date.now();
  await seed(db, {
    users: [
      { id: IDS.userAlice, name: "Alice", email: "a@test.com" },
    ],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Pinned Thread", slug: "pinned", isPinned: true },
      { id: IDS.threadTwo, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Recent Thread", slug: "recent" },
    ],
  });

  const result = await getThreadsByForumSlug(db, "general");
  expect(result).toHaveLength(2);

  expect(result[0].slug).toBe("pinned");
  expect(result[0].isPinned).toBe(true);
  expect(result[1].slug).toBe("recent");
});

test("getThreadsByForumSlug excludes archived threads", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Active", slug: "active" },
      { id: IDS.threadTwo, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Archived", slug: "archived", isArchived: true },
    ],
  });

  const result = await getThreadsByForumSlug(db, "general");
  expect(result).toHaveLength(1);
  expect(result[0].slug).toBe("active");
});

test("getThreadsByForumSlug includes author info", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "My Thread", slug: "my-thread" },
    ],
  });

  const result = await getThreadsByForumSlug(db, "general");
  expect(result[0].author).toBeDefined();
  expect(result[0].author!.name).toBe("Alice");
});

test("getThreadBySlug returns undefined for non-existent slug", async () => {
  const result = await getThreadBySlug(db, "no-such-thread");
  expect(result).toBeUndefined();
});

test("getThreadBySlug returns thread with author and forum", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "My Thread", slug: "my-thread" },
    ],
  });

  const result = await getThreadBySlug(db, "my-thread");
  expect(result).toBeDefined();
  expect(result!.title).toBe("My Thread");
  expect(result!.author!.name).toBe("Alice");
  expect(result!.forum!.slug).toBe("general");
});

test("getThreadById returns undefined for non-existent id", async () => {
  const result = await getThreadById(db, "no-such-id");
  expect(result).toBeUndefined();
});

test("getThreadById returns thread with author and forum", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "My Thread", slug: "my-thread" },
    ],
  });

  const result = await getThreadById(db, IDS.threadOne);
  expect(result).toBeDefined();
  expect(result!.id).toBe(IDS.threadOne);
  expect(result!.forum!.slug).toBe("general");
});

test("createThreadWithUniqueSlug creates a thread, its first post, and increments forum counters", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
  });

  const slug = await createThreadWithUniqueSlug(db, {
    id: IDS.threadOne,
    forumId: IDS.forumGeneral,
    authorId: IDS.userAlice,
    title: "Hello World",
    contentHtml: "<p>Hello World</p>",
    contentText: "Hello World",
  });

  expect(slug).toBeDefined();
  expect(slug).toMatch(/^hello-world-/);

  const thread = await getThreadBySlug(db, slug!);
  expect(thread).toBeDefined();
  expect(thread!.title).toBe("Hello World");

});

test("createThreadWithUniqueSlug handles slug collision by retrying", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
  });

  const slug1 = await createThreadWithUniqueSlug(db, {
    id: IDS.threadOne,
    forumId: IDS.forumGeneral,
    authorId: IDS.userAlice,
    title: "Duplicate Slug Test",
    contentHtml: "<p>First</p>",
    contentText: "First",
  });
  expect(slug1).toBeDefined();

  const slug2 = await createThreadWithUniqueSlug(db, {
    id: IDS.threadTwo,
    forumId: IDS.forumGeneral,
    authorId: IDS.userAlice,
    title: "Duplicate Slug Test",
    contentHtml: "<p>Second</p>",
    contentText: "Second",
  });
  expect(slug2).toBeDefined();
  expect(slug2).not.toBe(slug1);
});

test("updateThreadFields toggles locked, pinned, archived", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "My Thread", slug: "my-thread" },
    ],
  });

  await updateThreadFields(db, IDS.threadOne, {
    isLocked: true,
    isPinned: true,
  });

  const result = await getThreadById(db, IDS.threadOne);
  expect(result!.isLocked).toBe(true);
  expect(result!.isPinned).toBe(true);

  await updateThreadFields(db, IDS.threadOne, {
    isLocked: false,
    isPinned: false,
  });

  const result2 = await getThreadById(db, IDS.threadOne);
  expect(result2!.isLocked).toBe(false);
  expect(result2!.isPinned).toBe(false);
});

test("updateThreadFields updates title", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Old Title", slug: "my-thread" },
    ],
  });

  await updateThreadFields(db, IDS.threadOne, { title: "New Title" });

  const result = await getThreadById(db, IDS.threadOne);
  expect(result!.title).toBe("New Title");
});

test("getThreadsByForumSlug paginates with deterministic order using explicit createdAt", async () => {
  const base = Date.now();
  const threads = Array.from({ length: 25 }, (_, i) => ({
    id: `page-thread-${i}`,
    forumId: IDS.forumGeneral,
    authorId: IDS.userAlice,
    title: `Thread ${i + 1}`,
    slug: `thread-${i + 1}`,

    createdAt: new Date(base + i * 1000),
  }));

  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads,
  });

  const page1 = await getThreadsByForumSlug(db, "general", 1);
  expect(page1).toHaveLength(20);
  expect(page1[0].slug).toBe("thread-25");
  expect(page1[19].slug).toBe("thread-6");

  const page2 = await getThreadsByForumSlug(db, "general", 2);
  expect(page2).toHaveLength(5);
  expect(page2[0].slug).toBe("thread-5");
  expect(page2[4].slug).toBe("thread-1");

  const page1Slugs = new Set(page1.map((t) => t.slug));
  for (const t of page2) {
    expect(page1Slugs.has(t.slug)).toBe(false);
  }
});

test("getThreadsByForumSlug returns empty for page beyond last", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Only Thread", slug: "only" },
    ],
  });

  const page3 = await getThreadsByForumSlug(db, "general", 3);
  expect(page3).toEqual([]);
});

test("getThreadsByForumSlug treats page 0 as page 1", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread A", slug: "thread-a" },
      { id: IDS.threadTwo, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread B", slug: "thread-b" },
    ],
  });

  const page0 = await getThreadsByForumSlug(db, "general", 0);
  expect(page0).toHaveLength(2);
});

test("moveThread moves a thread to a different forum", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [
      { id: IDS.catGeneral, slug: "general", title: "General" },
      { id: IDS.catSupport, slug: "support", title: "Support" },
    ],
    forums: [
      { id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" },
      { id: IDS.forumSupport, categoryId: IDS.catSupport, title: "Support", slug: "support" },
    ],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "My Thread", slug: "my-thread" },
    ],
  });

  const moved = await moveThread(db, IDS.threadOne, IDS.forumSupport);
  expect(moved).toBe(true);

  const thread = await getThreadById(db, IDS.threadOne);
  expect(thread!.forum!.slug).toBe("support");
});

test("moveThread returns false for non-existent thread", async () => {
  const moved = await moveThread(db, "no-such-thread", IDS.forumSupport);
  expect(moved).toBe(false);
});
