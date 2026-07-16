/// <reference path="../../worker-configuration.d.ts" />

import { escapeHtml, createAuthFromEnv, createForumDb } from "./helpers";
import { jsonResponse, str, getSession, hasPermission } from "./helpers";
import { getTurnstileToken, verifyTurnstile } from "../../src/lib/turnstile";
import {
  getForumBySlug,
  getThreadBySlug,
  getThreadById,
  getPostById,
  createPost,
  createThreadWithUniqueSlug,
  updateThreadFields,
  moveThread,
  createNotification,
  insertModerationLog,
  getUserRole,
} from "../../src/lib/db";

export async function handleCreateThread(request: Request, env: Env): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in to create a thread." }, 401);
  }

  const body = (await request.json()) as {
    title?: string;
    content?: string;
    forumSlug?: string;
  };

  const title = str(body.title, "").trim();
  const rawContent = str(body.content, "").trim();
  const contentHtml = str((body as any).contentHtml ?? body.content ?? "", "").trim();
  const contentJson = str((body as any).contentJson ?? "", "").trim();
  const forumSlug = str(body.forumSlug, "").trim();
  const token = getTurnstileToken(request) ?? "";

  const finalHtml = contentHtml || escapeHtml(rawContent);
  const finalText = rawContent;
  const finalJson = contentJson || JSON.stringify({ type: "root", children: [{ text: finalText }] });

  if (title.length < 3 || title.length > 200) {
    return jsonResponse({ success: false, status: "Title must be between 3 and 200 characters." }, 400);
  }

  if (finalText.length < 10 || finalText.length > 10000) {
    return jsonResponse({ success: false, status: "Content must be between 10 and 10000 characters." }, 400);
  }

  if (!forumSlug) {
    return jsonResponse({ success: false, status: "Forum is required." }, 400);
  }

  const turnstileOk = await verifyTurnstile(token);
  if (!turnstileOk) {
    return jsonResponse({ success: false, status: "Turnstile verification failed. Please try again." }, 403);
  }

  const db = createForumDb(env.DB);
  const forum = await getForumBySlug(db, forumSlug);
  if (!forum) {
    return jsonResponse({ success: false, status: "Forum not found." }, 404);
  }

  const threadId = crypto.randomUUID();
  const slug = await createThreadWithUniqueSlug(db, {
    id: threadId,
    forumId: forum.id,
    authorId: user.id,
    title,
    contentHtml: finalHtml,
    contentText: finalText,
    contentJson: finalJson !== JSON.stringify({ type: "root", children: [{ text: finalText }] }) ? finalJson : undefined,
  });

  if (!slug) {
    return jsonResponse({ success: false, status: "Unable to create thread. Please try again." }, 500);
  }

  return jsonResponse({ success: true, status: "Thread created.", redirect: `/t/${slug}` }, 200);
}

export async function handleReply(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in to reply." }, 401);
  }

  const db = createForumDb(env.DB);
  let thread = await getThreadById(db, threadId);
  if (!thread) thread = await getThreadBySlug(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  if (thread.isLocked) {
    return jsonResponse({ success: false, status: "This thread is locked." }, 403);
  }

  if (thread.isArchived) {
    return jsonResponse({ success: false, status: "This thread is archived." }, 403);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  if (!hasPermission(role, "member")) {
    return jsonResponse({ success: false, status: "You do not have permission to reply." }, 403);
  }

  const body = (await request.json()) as { content?: string; contentHtml?: string; contentJson?: string };
  const rawContent = str(body.content, "").trim();
  const contentHtml = str(body.contentHtml, escapeHtml(rawContent));
  const contentJson = str(body.contentJson, "");

  if (rawContent.length < 10 || rawContent.length > 10000) {
    return jsonResponse({ success: false, status: "Content must be between 10 and 10000 characters." }, 400);
  }

  const token = getTurnstileToken(request) ?? "";
  const turnstileOk = await verifyTurnstile(token);
  if (!turnstileOk) {
    return jsonResponse({ success: false, status: "Turnstile verification failed. Please try again." }, 403);
  }

  const result = await createPost(db, {
    threadId,
    authorId: user.id,
    contentHtml,
    contentText: rawContent,
    contentJson: contentJson || undefined,
  });

  if (!result) {
    return jsonResponse({ success: false, status: "Unable to post reply. Please try again." }, 500);
  }

  if (thread.authorId !== user.id) {
    await createNotification(db, {
      userId: thread.authorId,
      actorId: user.id,
      type: "reply",
      message: `${user.name} replied to your thread "${thread.title}"`,
      referenceUrl: `/t/${thread.slug}#post-${result.id}`,
      referenceId: result.id,
    });
  }

  return jsonResponse({ success: true, status: "Reply posted.", redirect: `/t/${thread.slug}#post-${result.id}` }, 200);
}

export async function handleEditThread(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  const isOwner = thread.authorId === user.id;
  if (!isOwner && !hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "You can only edit your own threads." }, 403);
  }

  const body = (await request.json()) as { title?: string };
  const title = str(body.title, "").trim();

  if (title.length < 3 || title.length > 200) {
    return jsonResponse({ success: false, status: "Title must be between 3 and 200 characters." }, 400);
  }

  await updateThreadFields(db, threadId, { title });
  return jsonResponse({ success: true, status: "Thread updated." }, 200);
}

export async function handleLockThread(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  if (!hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "Moderator access required." }, 403);
  }

  const body = (await request.json()) as { locked?: boolean; reason?: string };
  const locked = body.locked !== undefined ? !!body.locked : !thread.isLocked;

  await updateThreadFields(db, threadId, { isLocked: locked });
  await insertModerationLog(db, {
    moderatorId: user.id,
    actionType: locked ? "lock" : "unlock",
    targetType: "thread",
    targetId: threadId,
    reason: str(body.reason, "") || undefined,
  });

  return jsonResponse({ success: true, status: locked ? "Thread locked." : "Thread unlocked.", locked }, 200);
}

export async function handlePinThread(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  if (!hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "Moderator access required." }, 403);
  }

  const body = (await request.json()) as { pinned?: boolean; reason?: string };
  const pinned = body.pinned !== undefined ? !!body.pinned : !thread.isPinned;

  await updateThreadFields(db, threadId, { isPinned: pinned });
  await insertModerationLog(db, {
    moderatorId: user.id,
    actionType: pinned ? "pin" : "unpin",
    targetType: "thread",
    targetId: threadId,
    reason: str(body.reason, "") || undefined,
  });

  return jsonResponse({ success: true, status: pinned ? "Thread pinned." : "Thread unpinned.", pinned }, 200);
}

export async function handleMoveThread(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  if (!hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "Moderator access required." }, 403);
  }

  const body = (await request.json()) as { forumSlug?: string; reason?: string };
  const forumSlug = str(body.forumSlug, "").trim();

  if (!forumSlug) {
    return jsonResponse({ success: false, status: "Target forum is required." }, 400);
  }

  const targetForum = await getForumBySlug(db, forumSlug);
  if (!targetForum) {
    return jsonResponse({ success: false, status: "Target forum not found." }, 404);
  }

  if (targetForum.id === thread.forumId) {
    return jsonResponse({ success: false, status: "Thread is already in that forum." }, 400);
  }

  const moved = await moveThread(db, threadId, targetForum.id);
  if (!moved) {
    return jsonResponse({ success: false, status: "Unable to move thread." }, 500);
  }

  await insertModerationLog(db, {
    moderatorId: user.id,
    actionType: "move",
    targetType: "thread",
    targetId: threadId,
    reason: str(body.reason, "") || undefined,
    metadata: JSON.stringify({ fromForum: thread.forum?.slug, toForum: forumSlug }),
  });

  return jsonResponse({ success: true, status: "Thread moved.", redirect: `/f/${forumSlug}` }, 200);
}

export async function handleDeleteThread(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  const isOwner = thread.authorId === user.id;
  if (!isOwner && !hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "You can only delete your own threads." }, 403);
  }

  const body = (await request.json()) as { reason?: string };
  const reason = str(body.reason, "") || undefined;

  await updateThreadFields(db, threadId, { isArchived: true });

  if (!isOwner) {
    await insertModerationLog(db, {
      moderatorId: user.id,
      actionType: "archive",
      targetType: "thread",
      targetId: threadId,
      reason,
    });
  }

  return jsonResponse({ success: true, status: "Thread deleted.", redirect: `/f/${thread.forum?.slug ?? ""}` }, 200);
}
