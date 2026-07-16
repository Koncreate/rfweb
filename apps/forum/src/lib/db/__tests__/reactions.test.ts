/// <reference types="bun-types" />

import { test, expect, beforeEach } from "bun:test";
import { getDb, seed, IDS } from "./helpers";
import type { ForumDb } from "../client";
import { getReactionsForPost, getUserReactionsForPost, toggleReaction } from "../reactions";

let db: ForumDb;

beforeEach(() => {
  db = getDb();
});

test("getReactionsForPost returns empty array when no reactions exist", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
  });

  const result = await getReactionsForPost(db, IDS.postOne);
  expect(result).toEqual([]);
});

test("getReactionsForPost returns grouped counts sorted by emoji", async () => {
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
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
    reactions: [
      { id: "r1", postId: IDS.postOne, userId: IDS.userAlice, emoji: "👍" },
      { id: "r2", postId: IDS.postOne, userId: IDS.userBob, emoji: "👍" },
      { id: "r3", postId: IDS.postOne, userId: IDS.userAlice, emoji: "🎉" },
    ],
  });

  const result = await getReactionsForPost(db, IDS.postOne);
  expect(result).toHaveLength(2);

  expect(result[0].emoji).toBe("🎉");
  expect(result[0].count).toBe(1);
  expect(result[1].emoji).toBe("👍");
  expect(result[1].count).toBe(2);
});

test("getReactionsForPost returns zero-count emoji — no, the query only returns emoji that have at least one reaction", async () => {

  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
    reactions: [
      { id: "r1", postId: IDS.postOne, userId: IDS.userAlice, emoji: "🔥" },
    ],
  });

  const result = await getReactionsForPost(db, IDS.postOne);
  expect(result).toHaveLength(1);
  expect(result[0].emoji).toBe("🔥");
  expect(result[0].count).toBe(1);
});

test("getUserReactionsForPost returns empty set for user with no reactions", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
  });

  const result = await getUserReactionsForPost(db, IDS.postOne, IDS.userAlice);
  expect(result.size).toBe(0);
});

test("getUserReactionsForPost returns set of emoji the user reacted with", async () => {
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
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
    reactions: [
      { id: "r1", postId: IDS.postOne, userId: IDS.userAlice, emoji: "👍" },
      { id: "r2", postId: IDS.postOne, userId: IDS.userAlice, emoji: "🎉" },
      { id: "r3", postId: IDS.postOne, userId: IDS.userBob, emoji: "👍" },
    ],
  });

  const aliceReactions = await getUserReactionsForPost(db, IDS.postOne, IDS.userAlice);
  expect(aliceReactions.size).toBe(2);
  expect(aliceReactions.has("👍")).toBe(true);
  expect(aliceReactions.has("🎉")).toBe(true);

  const bobReactions = await getUserReactionsForPost(db, IDS.postOne, IDS.userBob);
  expect(bobReactions.size).toBe(1);
  expect(bobReactions.has("👍")).toBe(true);
});

test("toggleReaction adds a reaction that doesn't exist yet", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
  });

  const result = await toggleReaction(db, IDS.postOne, IDS.userAlice, "👍");
  expect(result.active).toBe(true);

  const reactions = await getReactionsForPost(db, IDS.postOne);
  expect(reactions).toHaveLength(1);
  expect(reactions[0].emoji).toBe("👍");
  expect(reactions[0].count).toBe(1);
});

test("toggleReaction removes an existing reaction", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
    reactions: [
      { id: "r1", postId: IDS.postOne, userId: IDS.userAlice, emoji: "👍" },
    ],
  });

  const result = await toggleReaction(db, IDS.postOne, IDS.userAlice, "👍");
  expect(result.active).toBe(false);

  const reactions = await getReactionsForPost(db, IDS.postOne);
  expect(reactions).toHaveLength(0);
});

test("toggleReaction does not affect other users' reactions", async () => {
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
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
    reactions: [
      { id: "r1", postId: IDS.postOne, userId: IDS.userAlice, emoji: "👍" },
      { id: "r2", postId: IDS.postOne, userId: IDS.userBob, emoji: "👍" },
    ],
  });

  await toggleReaction(db, IDS.postOne, IDS.userAlice, "👍");

  const reactions = await getReactionsForPost(db, IDS.postOne);
  expect(reactions).toHaveLength(1);
  expect(reactions[0].count).toBe(1);

  const bobReactions = await getUserReactionsForPost(db, IDS.postOne, IDS.userBob);
  expect(bobReactions.has("👍")).toBe(true);
});

test("toggleReaction supports multiple emoji types per user", async () => {
  await seed(db, {
    users: [{ id: IDS.userAlice, name: "Alice", email: "a@test.com" }],
    categories: [{ id: IDS.catGeneral, slug: "general", title: "General" }],
    forums: [{ id: IDS.forumGeneral, categoryId: IDS.catGeneral, title: "General", slug: "general" }],
    threads: [
      { id: IDS.threadOne, forumId: IDS.forumGeneral, authorId: IDS.userAlice, title: "Thread", slug: "my-thread" },
    ],
    posts: [
      { id: IDS.postOne, threadId: IDS.threadOne, authorId: IDS.userAlice, contentText: "Test post" },
    ],
  });

  await toggleReaction(db, IDS.postOne, IDS.userAlice, "👍");
  await toggleReaction(db, IDS.postOne, IDS.userAlice, "🎉");
  await toggleReaction(db, IDS.postOne, IDS.userAlice, "🔥");

  const reactions = await getReactionsForPost(db, IDS.postOne);
  expect(reactions).toHaveLength(3);
});
