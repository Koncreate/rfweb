/// <reference path="../../worker-configuration.d.ts" />

import { escapeHtml, createForumDb } from "./helpers";
import { jsonResponse, getSession } from "./helpers";
import { getUnreadNotificationCount, getThreadById, getThreadBySlug, getPostsByThreadSlug } from "../../src/lib/db";

export const SSE_POLL_MS = 5000;
export const SSE_KEEPALIVE_MS = 30000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function* ssePoller<T>(
  fetch: () => Promise<T>,
  diff: (prev: T | null, curr: T) => string | null,
): AsyncGenerator<string, void, undefined> {
  let prev: T | null = null;
  while (true) {
    try {
      const curr = await fetch();
      const events = diff(prev, curr);
      if (events) yield events;
      prev = curr;
    } catch (err) {
      console.error("SSE poll error:", err);
    }
    await sleep(SSE_POLL_MS);
  }
}

export function sseStream(
  generator: AsyncGenerator<string, void, undefined>,
  onClose?: () => void,
): Response {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  (async () => {
    const keepalive = setInterval(async () => {
      try {
        await writer.write(encoder.encode(": keepalive\n\n"));
      } catch {
        clearInterval(keepalive);
      }
    }, SSE_KEEPALIVE_MS);

    try {
      for await (const events of generator) {
        await writer.write(encoder.encode(events));
      }
    } catch (err) {
      console.error("SSE stream error:", err);
    } finally {
      clearInterval(keepalive);
      onClose?.();
      try { await writer.close(); } catch {}
    }
  })();

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}

export async function handleNotificationsSSE(request: Request, env: Env): Promise<Response> {
  const user = await getSession(request, env);
  if (!user) {
    return jsonResponse({ success: false, status: "Authentication required." }, 401);
  }

  const db = createForumDb(env.DB);

  const generator = ssePoller(
    async () => {
      return getUnreadNotificationCount(db, user.id);
    },
    (prev, curr) => {
      if (prev === null || curr !== prev) {
        return `event: datastar-patch-signals\ndata: signals ${JSON.stringify({ unreadCount: curr })}\n\n`;
      }
      return null;
    },
  );

  return sseStream(generator);
}

export async function handleThreadSSE(request: Request, env: Env, slugOrId: string): Promise<Response> {
  const db = createForumDb(env.DB);

  const generator = ssePoller<{
    thread: Awaited<ReturnType<typeof getThreadBySlug>>;
    postsPage1: Awaited<ReturnType<typeof getPostsByThreadSlug>>;
    page: number;
  }>(
    async () => {
      const resolved = (await getThreadById(db, slugOrId)) ?? (await getThreadBySlug(db, slugOrId));
      const resolvedSlug = resolved?.slug ?? slugOrId;
      const postsPage1 = await getPostsByThreadSlug(db, resolvedSlug, 1);
      return { thread: resolved as any, postsPage1, page: 1 };
    },
    (prev, curr) => {
      if (!curr.thread) {
        return `event: datastar-patch-elements\ndata: selector #post-list\ndata: elements <div id="post-list" class="post-list"><p class="ink-faint">Thread not found.</p></div>\n\n`;
      }

      const events: string[] = [];

      if (prev && prev.thread) {
        if (prev.thread.isLocked !== curr.thread.isLocked ||
            prev.thread.isPinned !== curr.thread.isPinned ||
            prev.thread.isArchived !== curr.thread.isArchived ||
            prev.thread.title !== curr.thread.title) {
          const signals: Record<string, unknown> = {};
          if (prev.thread.isLocked !== curr.thread.isLocked) signals.isLocked = curr.thread.isLocked;
          if (prev.thread.isPinned !== curr.thread.isPinned) signals.isPinned = curr.thread.isPinned;
          if (prev.thread.isArchived !== curr.thread.isArchived) signals.isArchived = curr.thread.isArchived;
          if (prev.thread.title !== curr.thread.title) signals.threadTitle = escapeHtml(curr.thread.title);
          events.push(`event: datastar-patch-signals\ndata: signals ${JSON.stringify(signals)}\n\n`);
        }
      }

      const prevCount = prev?.postsPage1?.length ?? 0;
      const currCount = curr.postsPage1?.length ?? 0;
      if (currCount > prevCount && prev !== null) {
        const newPosts = (curr.postsPage1 ?? []).slice(prevCount);
        const newPostHtml = newPosts.map((post) => `
<article class="card post-card" id="post-${post.id}">
  <div class="post-header">
    <span class="post-author">${escapeHtml(post.author?.name ?? "Unknown")}</span>
    <time class="post-time" datetime="${new Date(post.createdAt).toISOString()}">
      ${new Date(post.createdAt).toLocaleDateString()}
    </time>
  </div>
  <div class="post-body">${post.contentHtml}</div>
  <div class="reaction-bar" data-init="@get('/api/fragments/reactions?post=${encodeURIComponent(post.id)}')">
    <span class="ink-faint" style="font-size:0.8125rem">Reactions</span>
  </div>
</article>`).join("\n");

        events.push(`event: datastar-patch-elements\ndata: selector #post-list\ndata: mode append\ndata: elements ${newPostHtml}\n\n`);
        events.push(`event: datastar-patch-signals\ndata: signals ${JSON.stringify({ replyCount: curr.thread?.replyCount })}\n\n`);
      }

      return events.length > 0 ? events.join("") : null;
    },
  );

  return sseStream(generator);
}
