/// <reference path="../../worker-configuration.d.ts" />

import { createAuthFromEnv } from "../../src/auth";
import { escapeHtml } from "../../src/lib/html";
import {
  createForumDb,
  roleLevel,
  getReactionsForPost,
  getUserReactionsForPost,
} from "../../src/lib/db";

export function jsonResponse(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function str(value: unknown, fallback: string): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek}w ago`;
  return date.toLocaleDateString();
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

export async function getSession(request: Request, env: Env): Promise<SessionUser | null> {
  try {
    const auth = createAuthFromEnv(env, undefined, new URL(request.url).origin);
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return null;
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: (session.user as any).image ?? null,
    };
  } catch {
    return null;
  }
}

export function hasPermission(role: string, required: string): boolean {
  return roleLevel(role) >= roleLevel(required);
}

export function sseResponse(events: string): Response {
  return new Response(events, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}

export function renderReactionBar(
  postId: string,
  reactionRows: { emoji: string; count: number }[],
  userEmojis: Set<string>,
): string {
  if (reactionRows.length === 0) {
    return `<div id="reaction-bar-${escapeHtml(postId)}" class="reaction-bar"><span class="ink-faint">No reactions yet.</span></div>`;
  }
  const buttons = reactionRows.map((r) => {
    const isActive = userEmojis.has(r.emoji);
    const activeClass = isActive ? " is-active" : "";
    return `<button class="reaction-btn${activeClass}" data-on:click="@post('/api/post/${escapeHtml(postId)}/react', { emoji: '${escapeHtml(r.emoji)}' })" data-emoji="${escapeHtml(r.emoji)}">${escapeHtml(r.emoji)} <span class="reaction-count">${r.count}</span></button>`;
  }).join("");
  return `<div id="reaction-bar-${escapeHtml(postId)}" class="reaction-bar">${buttons}</div>`;
}

export { createAuthFromEnv, escapeHtml, createForumDb };
export { getReactionsForPost, getUserReactionsForPost };
