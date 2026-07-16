/// <reference path="../../worker-configuration.d.ts" />

import { createForumDb } from "./helpers";

export function handleCspReport(
  request: Request,
  env: Env,
): Response {
  request.json()
    .catch(() => ({}))
    .then((report) => {
      const key = env.POSTHOG_PROJECT_API_KEY;
      if (!key) return;
      fetch("https://us.i.posthog.com/capture/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: key,
          event: "csp_violation",
          properties: { report, userAgent: request.headers.get("User-Agent") ?? "" },
        }),
      }).catch(() => {});
    })
    .catch(() => {});
  return new Response(null, { status: 204 });
}
import { jsonResponse, str, getSession, hasPermission, isValidEmail } from "./helpers";
import { getTurnstileToken, verifyTurnstile } from "../../src/lib/turnstile";
import {
  getForumBySlug,
  getThreadById,
  toggleBookmark,
  markNotificationRead,
  updateUserSettings,
  createForum as createForumRecord,
  updateForum,
  insertModerationLog,
  getUserRole,
} from "../../src/lib/db";

export async function handleContact(request: Request, env: Env): Promise<Response> {
  const body = (await request.json()) as {
    email?: string;
    message?: string;
  };

  const email = str(body.email, "");
  const message = str(body.message, "");
  const token = getTurnstileToken(request) ?? "";

  if (!isValidEmail(email) || message.trim().length < 3) {
    return jsonResponse({ success: false, status: "Invalid email or message too short." }, 400);
  }

  const ok = await verifyTurnstile(token);
  if (!ok) {
    return jsonResponse({ success: false, status: "Turnstile verification failed. Please try again." }, 403);
  }

  try {
    const key = `forum-contact:${Date.now()}:${crypto.randomUUID()}`;
    const value = JSON.stringify({
      email,
      message,
      createdAt: new Date().toISOString(),
    });
    await env.KV.put(key, value);
  } catch {
    return jsonResponse({ success: false, status: "Unable to save message. Please try again." }, 500);
  }

  return jsonResponse({ success: true, status: "Message received. We'll be in touch." }, 200);
}

export async function handleBookmark(request: Request, env: Env): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in to bookmark." }, 401);
  }

  const body = (await request.json()) as { threadId?: string };
  const threadId = str(body.threadId, "").trim();

  if (!threadId) {
    return jsonResponse({ success: false, status: "Thread ID is required." }, 400);
  }

  const db = createForumDb(env.DB);
  const thread = await getThreadById(db, threadId);
  if (!thread) {
    return jsonResponse({ success: false, status: "Thread not found." }, 404);
  }

  const role = await getUserRole(db, user.id, thread.forumId);
  if (!hasPermission(role, "member")) {
    return jsonResponse({ success: false, status: "You do not have permission to bookmark." }, 403);
  }

  const bookmarked = await toggleBookmark(db, user.id, threadId);
  return jsonResponse({ success: true, status: bookmarked ? "Bookmarked." : "Bookmark removed.", bookmarked }, 200);
}

export async function handleMarkNotificationRead(request: Request, env: Env, notificationId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const updated = await markNotificationRead(db, notificationId, user.id);
  if (!(updated as any)) {
    return jsonResponse({ success: false, status: "Notification not found." }, 404);
  }

  return jsonResponse({ success: true, status: "Marked as read." }, 200);
}

export async function handleSettings(request: Request, env: Env): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const body = (await request.json()) as { name?: string; image?: string };
  const name = str(body.name, "").trim();

  if (!name || name.length < 2) {
    return jsonResponse({ success: false, status: "Name must be at least 2 characters." }, 400);
  }

  const db = createForumDb(env.DB);
  await updateUserSettings(db, user.id, { name, image: body.image ?? undefined });
  return jsonResponse({ success: true, status: "Settings updated." }, 200);
}

export async function handleCreateForum(request: Request, env: Env): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const role = await getUserRole(db, user.id);
  if (!hasPermission(role, "administrator")) {
    return jsonResponse({ success: false, status: "Administrator access required." }, 403);
  }

  const body = (await request.json()) as { slug?: string; title?: string; description?: string; categoryId?: string };
  const slug = str(body.slug, "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const title = str(body.title, "").trim();
  const description = str(body.description, "").trim() || undefined;
  const categoryId = str(body.categoryId, "").trim() || undefined;

  if (!slug || slug.length < 2) {
    return jsonResponse({ success: false, status: "Slug must be at least 2 characters." }, 400);
  }

  if (!title || title.length < 2) {
    return jsonResponse({ success: false, status: "Title must be at least 2 characters." }, 400);
  }

  const forum = await createForumRecord(db, { slug, title, description, categoryId } as any);
  return jsonResponse({ success: true, status: "Forum created.", forum }, 200);
}

export async function handleEditForum(request: Request, env: Env, forumId: string): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "You must be signed in." }, 401);
  }

  const db = createForumDb(env.DB);
  const forum = await getForumBySlug(db, forumId) as any;
  if (!forum || !(forum as any).id) {
    return jsonResponse({ success: false, status: "Forum not found." }, 404);
  }

  const role = await getUserRole(db, user.id, forum.id);
  if (!hasPermission(role, "moderator")) {
    return jsonResponse({ success: false, status: "Moderator access required." }, 403);
  }

  const body = (await request.json()) as { title?: string; description?: string };
  const title = str(body.title, "").trim() || undefined;
  const description = str(body.description, "").trim() || undefined;

  if (!title && !description) {
    return jsonResponse({ success: false, status: "Nothing to update." }, 400);
  }

  await updateForum(db, forumId as any, { title, description } as any);
  return jsonResponse({ success: true, status: "Forum updated." }, 200);
}
