/// <reference types="bun-types" />

import { test, expect, beforeEach } from "bun:test";
import { getDb, seed, IDS } from "./helpers";
import type { ForumDb } from "../client";
import { getAllForums, getForumBySlug, createForum } from "../forums";

let db: ForumDb;

beforeEach(() => {
  db = getDb();
});

test("getAllForums returns empty array when no forums exist", async () => {
  const result = await getAllForums(db);
  expect(result).toEqual([]);
});

test("getAllForums returns forums ordered by sortOrder then title", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [
      { id: IDS.catGeneral, slug: "general", title: "General", sortOrder: 2 },
      { id: IDS.catSupport, slug: "support", title: "Support", sortOrder: 1 },
    ],
    forums: [
      { id: "f2", categoryId: IDS.catGeneral, title: "Z Forum", slug: "z-forum", sortOrder: 1 },
      { id: "f1", categoryId: IDS.catSupport, title: "A Forum", slug: "a-forum", sortOrder: 1 },
      { id: "f3", categoryId: IDS.catGeneral, title: "B Forum", slug: "b-forum", sortOrder: 2 },
    ],
  });

  const result = await getAllForums(db);

  expect(result).toHaveLength(3);

  expect(result[0].slug).toBe("a-forum");
  expect(result[0].category?.slug).toBe("support");

  expect(result[1].slug).toBe("z-forum");
  expect(result[1].category?.slug).toBe("general");

  expect(result[2].slug).toBe("b-forum");
  expect(result[2].category?.slug).toBe("general");
});

test("getAllForums includes category relation", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "Test Forum", slug: "test" }],
  });

  const result = await getAllForums(db);
  expect(result).toHaveLength(1);
  expect(result[0].category).toBeDefined();
  expect(result[0].category!.title).toBe("General");
});

test("getForumBySlug returns null for non-existent slug", async () => {
  const result = await getForumBySlug(db, "no-such-forum");
  expect(result).toBeUndefined();
});

test("getForumBySlug returns forum with category", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [
      { id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General Discussion", slug: "general", description: "Talk about stuff" },
    ],
  });

  const result = await getForumBySlug(db, "general");
  expect(result).toBeDefined();
  expect(result!.title).toBe("General Discussion");
  expect(result!.slug).toBe("general");
  expect(result!.description).toBe("Talk about stuff");
  expect(result!.category).toBeDefined();
  expect(result!.category!.slug).toBe("general");
});

test("getForumBySlug respects case-sensitive slug match", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
  });

  const result = await getForumBySlug(db, "General");

  expect(result).toBeUndefined();
});

test("createForum inserts a new forum and returns id + slug", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
  });

  const result = await createForum(db, {
    categoryId: IDS.catGeneral,
    title: "New Forum",
    slug: "new-forum",
    description: "A brand new forum",
  });

  expect(result.id).toBeDefined();
  expect(result.slug).toBe("new-forum");

  const fetched = await getForumBySlug(db, "new-forum");
  expect(fetched).toBeDefined();
  expect(fetched!.title).toBe("New Forum");
  expect(fetched!.description).toBe("A brand new forum");
});

test("createForum inserts a forum with null description", async () => {
  await seed(db, {
    users: [{ id: "x", name: "X", email: "x@x.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
  });

  const result = await createForum(db, {
    categoryId: IDS.catGeneral,
    title: "No Desc",
    slug: "no-desc",
  });

  expect(result.slug).toBe("no-desc");

  const fetched = await getForumBySlug(db, "no-desc");
  expect(fetched!.description).toBeNull();
});
