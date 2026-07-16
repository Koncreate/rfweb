/// <reference path="../worker-configuration.d.ts" />

import {
  handleHeaderFragment,
  handleForumsFragment,
  handleCategoriesFragment,
  handleThreadsFragment,
  handlePostsFragment,
  handleUserFragment,
  handleReactionsFragment,
  handleNotificationsFragment,
  handleSearchFragment,
  handleThreadMetaFragment,
} from "./handlers/fragments";

import {
  handleCreateThread,
  handleReply,
  handleEditThread,
  handleLockThread,
  handlePinThread,
  handleMoveThread,
  handleDeleteThread,
} from "./handlers/threads";

import {
  handleEditPost,
  handleDeletePost,
  handleReact,
} from "./handlers/posts";

import {
  handleNotificationsSSE,
  handleThreadSSE,
} from "./handlers/sse";

import {
  handleCspReport,
  handleContact,
  handleBookmark,
  handleMarkNotificationRead,
  handleSettings,
  handleCreateForum,
  handleEditForum,
} from "./handlers/misc";

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const pathname = new URL(request.url).pathname;

  if (pathname === "/api/fragments/header") {
    return handleHeaderFragment(request, env);
  }
  if (pathname === "/api/fragments/categories") {
    return handleCategoriesFragment(env);
  }
  if (pathname === "/api/fragments/forums") {
    return handleForumsFragment(env);
  }
  if (pathname === "/api/fragments/threads") {
    return handleThreadsFragment(request, env);
  }
  if (pathname === "/api/fragments/posts") {
    return handlePostsFragment(request, env);
  }
  if (pathname === "/api/fragments/user") {
    return handleUserFragment(request, env);
  }
  if (pathname === "/api/fragments/reactions") {
    return handleReactionsFragment(request, env);
  }
  if (pathname === "/api/fragments/notifications") {
    return handleNotificationsFragment(request, env);
  }
  if (pathname === "/api/fragments/thread-meta") {
    return handleThreadMetaFragment(request, env);
  }
  if (pathname === "/api/search") {
    return handleSearchFragment(request, env);
  }

  if (pathname === "/api/csp-report" && request.method === "POST") {
    return handleCspReport(request, env);
  }

  if (pathname === "/api/contact" && request.method === "POST") {
    return handleContact(request, env);
  }
  if (pathname === "/api/thread" && request.method === "POST") {
    return handleCreateThread(request, env);
  }

  if (pathname === "/api/sse/notifications") {
    return handleNotificationsSSE(request, env);
  }

  const threadSSEMatch = pathname.match(/^\/api\/sse\/thread\/([^/]+)$/);
  if (threadSSEMatch) {
    return handleThreadSSE(request, env, threadSSEMatch[1]);
  }

  if (request.method === "POST") {
    let m;

    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/reply$/))) {
      return handleReply(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/edit$/))) {
      return handleEditThread(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/lock$/))) {
      return handleLockThread(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/pin$/))) {
      return handlePinThread(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/move$/))) {
      return handleMoveThread(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/thread\/([^/]+)\/delete$/))) {
      return handleDeleteThread(request, env, m[1]);
    }

    if ((m = pathname.match(/^\/api\/post\/([^/]+)\/edit$/))) {
      return handleEditPost(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/post\/([^/]+)\/delete$/))) {
      return handleDeletePost(request, env, m[1]);
    }
    if ((m = pathname.match(/^\/api\/post\/([^/]+)\/react$/))) {
      return handleReact(request, env, m[1]);
    }

    if (pathname === "/api/bookmark") {
      return handleBookmark(request, env);
    }
    if ((m = pathname.match(/^\/api\/notification\/([^/]+)\/read$/))) {
      return handleMarkNotificationRead(request, env, m[1]);
    }
    if (pathname === "/api/settings") {
      return handleSettings(request, env);
    }
    if (pathname === "/api/forum") {
      return handleCreateForum(request, env);
    }
    if ((m = pathname.match(/^\/api\/forum\/([^/]+)\/edit$/))) {
      return handleEditForum(request, env, m[1]);
    }
  }

  const forumMatch = pathname.match(/^\/f\/([^/]+)\/?$/);
  if (forumMatch && !forumMatch[1].endsWith(".html")) {
    const rawSlug = forumMatch[1];
    if (!/^[a-zA-Z0-9\-_.]+$/.test(rawSlug)) {
      return context.next();
    }
    const slug = rawSlug;
    try {
      const response = await env.ASSETS.fetch(new URL("/f/index.html", request.url));
      if (!response.ok) return context.next();

      return new HTMLRewriter()
        .on('input[name="forumSlug"]', {
          element(e) {
            e.setAttribute("value", slug);
          },
        })
        .on('#thread-list', {
          element(e) {
            e.setAttribute("data-init", `@get('/api/fragments/threads?forum=${encodeURIComponent(slug)}')`);
          },
        })
        .transform(response);
    } catch (err) {
      console.error("Failed to serve dynamic forum page:", err);
      return context.next();
    }
  }

  const threadMatch = pathname.match(/^\/t\/([^/]+)\/?$/);
  if (threadMatch && !threadMatch[1].endsWith(".html")) {
    const rawSlug = threadMatch[1];
    if (!/^[a-zA-Z0-9\-_.]+$/.test(rawSlug)) {
      return context.next();
    }
    const slug = rawSlug;
    try {
      const response = await env.ASSETS.fetch(new URL("/t/index.html", request.url));
      if (!response.ok) return context.next();

      return new HTMLRewriter()
        .on('#thread-meta', {
          element(e) {
            e.setAttribute("data-init", `@get('/api/fragments/thread-meta?thread=${encodeURIComponent(slug)}')`);
          },
        })
        .on('#post-list', {
          element(e) {
            e.setAttribute("data-init", `@get('/api/fragments/posts?thread=${encodeURIComponent(slug)}')`);
          },
        })
        .on('#load-more', {
          element(e) {
            e.setAttribute("data-on:click", `@get('/api/fragments/posts?thread=${encodeURIComponent(slug)}&page=2')`);
          },
        })
        .on('.reply-form', {
          element(e) {
            e.setAttribute("data-action", `/api/thread/${encodeURIComponent(slug)}/reply`);
          },
        })
        .transform(response);
    } catch (err) {
      console.error("Failed to serve dynamic thread page:", err);
      return context.next();
    }
  }

  return context.next();
};
