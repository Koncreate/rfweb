/// <reference path="../../worker-configuration.d.ts" />

import { escapeHtml, createForumDb } from "./helpers";
import { jsonResponse, str, getSession, hasPermission, sseResponse, renderReactionBar } from "./helpers";
import {
  getPostById,
  editPost,
  softDeletePost,
  toggleReaction,
  getReactionsForPost,
  getUserReactionsForPost,
  insertModerationLog,
  getUserRole,
} from "../../src/lib/db";

export async function handleEditPost(request: Request, env: Env, postId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const post = await getPostById(db, postId);
  if (!post) {
    return jsonResponse({ success: false, status: "Post not found." }, 404);
  }

  if (post.isDeleted) {
    return jsonResponse({ success: false, status: "This post has been deleted." }, 403);
  }

  const forumId = post.thread?.forumId;
  if (!forumId) {
    return jsonResponse({ success: false, status: "Unable to determine forum." }, 500);
  }

  const role = await getUserRole(db, user.id, forumId);
  const isOwner = post.authorId === user.id;
  if (!isOwner && !hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "You can only edit your own posts." }, 403);
  }

  const body = (await request.json()) as { content?: string };
  const content = str(body.content, "").trim();

  if (content.length < 10 || content.length > 10000) {
    return jsonResponse({ success: false, status: "Content must be between 10 and 10000 characters." }, 400);
  }

  await editPost(db, postId, escapeHtml(content), content);
  return jsonResponse({ success: true, status: "Post updated." }, 200);
}

export async function handleDeletePost(request: Request, env: Env, postId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const post = await getPostById(db, postId);
  if (!post) {
    return jsonResponse({ success: false, status: "Post not found." }, 404);
  }

  if (post.isDeleted) {
    return jsonResponse({ success: false, status: "This post has already been deleted." }, 400);
  }

  const forumId = post.thread?.forumId;
  if (!forumId) {
    return jsonResponse({ success: false, status: "Unable to determine forum." }, 500);
  }

  const role = await getUserRole(db, user.id, forumId);
  const isOwner = post.authorId === user.id;
  if (!isOwner && !hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "You can only delete your own posts." }, 403);
  }

  const body = (await request.json()) as { reason?: string };
  const reason = str(body.reason, "") || undefined;

  await softDeletePost(db, postId);

  if (!isOwner) {
    await insertModerationLog(db, {
      moderatorId: user.id,
      actionType: "soft_delete",
      targetType: "post",
      targetId: postId,
      reason,
    });
  }

  return jsonResponse({ success: true, status: "Post deleted." }, 200);
}

export async function handleReact(request: Request, env: Env, postId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in to react." }, 401);
  }

  const db = createForumDb(env.DB);
  const post = await getPostById(db, postId);
  if (!post || post.isDeleted) {
    return jsonResponse({ success: false, status: "Post not found." }, 404);
  }

  const forumId = post.thread?.forumId;
  if (!forumId) {
    return jsonResponse({ success: false, status: "Unable to determine forum." }, 500);
  }

  const role = await getUserRole(db, user.id, forumId);
  if (!hasPermission(role, "member")) {
    return jsonResponse({ success: false, status: "You do not have permission to react." }, 403);
  }

  const body = (await request.json()) as { emoji?: string };
  const emoji = str(body.emoji, "").trim();

  if (!emoji || emoji.length > 10) {
    return jsonResponse({ success: false, status: "Invalid emoji." }, 400);
  }

  await toggleReaction(db, postId, user.id, emoji);

  const [reactionRows, userEmojis] = await Promise.all([
    getReactionsForPost(db, postId),
    getUserReactionsForPost(db, postId, user.id),
  ]);

  const barHtml = renderReactionBar(postId, reactionRows, userEmojis);
  const sse = `event: datastar-patch-elements\ndata: selector #reaction-bar-${postId}\ndata: elements ${barHtml}\n\n`;

  return sseResponse(sse);
}
