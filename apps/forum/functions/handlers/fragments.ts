/// <reference path="../../worker-configuration.d.ts" />

import { escapeHtml, createAuthFromEnv, createForumDb } from "./helpers";
import { jsonResponse, str, formatRelativeTime } from "./helpers";
import {
  getAllForums,
  getForumBySlug,
  getThreadsByForumSlug,
  getPostsByThreadSlug,
  getReactionsForPost,
  getUserReactionsForPost,
  getNotificationsByUserId,
  searchThreads,
  searchPosts,
  getThreadById,
  getThreadBySlug,
  getUserRole,
  roleLevel,
} from "../../src/lib/db";

export async function handleHeaderFragment(request: Request, env: Env): Promise<Response> {
  let user = null;
  try {
    const auth = createAuthFromEnv(env, undefined, new URL(request.url).origin);
    const session = await auth.api.getSession({ headers: request.headers });
    user = session?.user ?? null;
  } catch {
    user = null;
  }

  const url = new URL(request.url);
  const current = url.searchParams.get("current") ?? "/";
  const currentAttr = (href: string) =>
    href === current ? ' aria-current="page"' : "";

  const accountLabel = user ? escapeHtml(user.name) : "Sign in";

  const notifBadge = user
    ? `<div class="notif-badge" data-show="$user" style="display:none"
              data-init="window.__sseManager && window.__sseManager.connect('/api/sse/notifications')">
         <a href="/notifications" title="Notifications" class="notif-link">
           <span class="notif-bell">&#128276;</span>
           <span class="notif-count" data-text="$unreadCount">0</span>
         </a>
       </div>`
    : "";

  const html = `<header class="forum-header">
  <a href="/" class="brand"${currentAttr("/")}>Forum</a>
  <nav aria-label="Primary">
    <a href="/forums"${currentAttr("/forums")}>Forums</a>
    <a href="/search"${currentAttr("/search")}>Search</a>
    ${notifBadge}
    <a href="/account"${currentAttr("/account")}>${accountLabel}</a>
  </nav>
</header>`;

  return new Response(html, { headers: { "Content-Type": "text/html" } });
}

export async function handleForumsFragment(env: Env): Promise<Response> {
  try {
    const db = createForumDb(env.DB);
    const allForums = await getAllForums(db);

    if (allForums.length === 0) {
      return new Response(
        `<div id="forum-list" class="forum-list"><p class="ink-faint">No forums yet.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const html = `
      <div id="forum-list" class="forum-list">
        ${allForums.map((forum) => `
          <article class="card forum-card">
            <h3><a href="/f/${escapeHtml(forum.slug)}">${escapeHtml(forum.title)}</a></h3>
            <p>${escapeHtml(forum.description ?? "")}</p>
          </article>
        `).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleForumsFragment error:", err);
    return new Response(
      `<div id="forum-list" class="forum-list"><p class="ink-faint">Unable to load forums.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleCategoriesFragment(env: Env): Promise<Response> {
  try {
    const db = createForumDb(env.DB);
    const allForums = await getAllForums(db);

    if (allForums.length === 0) {
      return new Response(
        `<div id="category-list" class="forum-list"><p class="ink-faint">No forums yet.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const byCategory = new Map<string, typeof allForums>();
    for (const forum of allForums) {
      const cat = forum.category?.title ?? "Forums";
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat)!.push(forum);
    }

    const html = `
      <div id="category-list" class="category-list">
        ${Array.from(byCategory.entries()).map(([category, catForums]) => `
          <section class="category-card">
            <h3>${escapeHtml(category)}</h3>
            <div class="forum-list">
              ${catForums.map((forum) => `
                <article class="card forum-card">
                  <h4><a href="/f/${escapeHtml(forum.slug)}">${escapeHtml(forum.title)}</a></h4>
                  <p>${escapeHtml(forum.description ?? "")}</p>
                </article>
              `).join("\n")}
            </div>
          </section>
        `).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleCategoriesFragment error:", err);
    return new Response(
      `<div id="category-list" class="category-list"><p class="ink-faint">Unable to load categories.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleThreadsFragment(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const forumSlug = url.searchParams.get("forum");

    if (!forumSlug) {
      return new Response(
        `<div id="thread-list" class="thread-list"><p class="ink-faint">Select a forum.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const db = createForumDb(env.DB);
    const forum = await getForumBySlug(db, forumSlug);

    if (!forum) {
      return new Response(
        `<div id="thread-list" class="thread-list"><p class="ink-faint">Forum not found.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const threadRows = await getThreadsByForumSlug(db, forumSlug, page);

    if (threadRows.length === 0) {
      return new Response(
        `<div id="thread-list" class="thread-list"><p class="ink-faint">No threads yet.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const html = `
      <div id="thread-list" class="thread-list">
        ${threadRows.map((thread) => `
          <div class="thread-row">
            <a href="/t/${escapeHtml(thread.slug)}">${escapeHtml(thread.title)}</a>
            <span class="thread-meta">${thread.replyCount} replies · by ${escapeHtml(thread.author?.name ?? "Unknown")}</span>
          </div>
        `).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleThreadsFragment error:", err);
    return new Response(
      `<div id="thread-list" class="thread-list"><p class="ink-faint">Unable to load threads.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handlePostsFragment(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const threadSlug = url.searchParams.get("thread");
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));

    if (!threadSlug) {
      return new Response(
        `<div id="post-list" class="post-list"><p class="ink-faint">Select a thread.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const db = createForumDb(env.DB);
    const postRows = await getPostsByThreadSlug(db, threadSlug, page);

    if (postRows.length === 0) {
      return new Response(
        `<div id="post-list" class="post-list"><p class="ink-faint">No posts yet.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const html = `
      <div id="post-list" class="post-list">
        ${postRows.map((post) => {
          return `
          <article class="card post-card" id="post-${post.id}">
            <div class="post-header">
              <span class="post-author">${escapeHtml(post.author?.name ?? "Unknown")}</span>
              <time class="post-time" datetime="${new Date(post.createdAt).toISOString()}">
                ${new Date(post.createdAt).toLocaleDateString()}
              </time>
              ${post.editedAt
                ? `<span class="post-edited" title="Edited ${new Date(post.editedAt).toLocaleString()}">(edited)</span>`
                : ''}
            </div>
            <div class="post-body">
              ${post.contentHtml}
            </div>
            <div class="reaction-bar"
                 data-init="@get('/api/fragments/reactions?post=${encodeURIComponent(post.id)}')">
              <span class="ink-faint" style="font-size:0.8125rem">Reactions</span>
            </div>
            <div class="post-footer">
              <div class="post-actions">
                <button class="action-btn"
                        data-on:click="$editingPost_${post.id} = !$editingPost_${post.id}"
                        title="Edit this post"
                        data-show="$isOwner || $isMod"
                        style="display:none">
                  &#9998; Edit
                </button>
                <button class="action-btn danger"
                        data-on:click="confirm('Delete this post?') && @post('/api/post/${post.id}/delete', {})"
                        title="Delete this post"
                        data-show="$isOwner || $isMod"
                        style="display:none">
                  &#128465; Delete
                </button>
              </div>
              <span class="post-time">#${postRows.indexOf(post) + 1 + ((page - 1) * 20)}</span>
            </div>
            <div data-show="$editingPost_${post.id}" style="display:none;margin-block-start:var(--vs-s,0.5rem)">
              <form class="stack"
                    data-on:submit__prevent="@post('/api/post/${post.id}/edit', { content: $editContent_${post.id} }) + $editingPost_${post.id} = false">
                <textarea data-bind="$editContent_${post.id}" rows="4" required minlength="10" maxlength="10000"></textarea>
                <div class="cluster" style="display:flex;gap:var(--vs-s,0.5rem)">
                  <button type="submit">Save</button>
                  <button type="button" class="secondary" data-on:click="$editingPost_${post.id} = false">Cancel</button>
                </div>
              </form>
            </div>
          </article>
        `;
        }).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handlePostsFragment error:", err);
    return new Response(
      `<div id="post-list" class="post-list"><p class="ink-faint">Unable to load posts.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleUserFragment(request: Request, env: Env): Promise<Response> {
  let user = null;
  try {
    const auth = createAuthFromEnv(env, undefined, new URL(request.url).origin);
    const session = await auth.api.getSession({ headers: request.headers });
    user = session?.user ?? null;
  } catch {
    user = null;
  }

  if (!user) {
    return new Response(
      `<div id="user-panel" data-init="$user = null"><a href="/account">Sign in</a></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }

  const html = `
    <div id="user-panel" data-init='$user = { name: ${JSON.stringify(user.name)}, email: ${JSON.stringify(user.email)} }'>
      <p>Signed in as <strong>${escapeHtml(user.name)}</strong></p>
      <p>Email: ${escapeHtml(user.email)}</p>
    </div>
  `;
  return new Response(html, { headers: { "Content-Type": "text/html" } });
}

export async function handleReactionsFragment(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const postId = url.searchParams.get("post");

    if (!postId) {
      return new Response(
        `<div id="reaction-bar-unknown" class="reaction-bar"><span class="ink-faint">No post specified.</span></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const db = createForumDb(env.DB);
    const [reactionRows, userEmojis] = await Promise.all([
      getReactionsForPost(db, postId),
      (async () => {
    try {
      const auth = createAuthFromEnv(env, undefined, url.origin);
      const session = await auth.api.getSession({ headers: request.headers });
      if (!session?.user) return new Set<string>();
      return getUserReactionsForPost(db, postId, session.user.id);
    } catch {
      return new Set<string>();
    }
      })(),
    ]);

    if (reactionRows.length === 0) {
      return new Response(
        `<div id="reaction-bar-${escapeHtml(postId)}" class="reaction-bar"><span class="ink-faint">No reactions yet.</span></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const html = `
      <div id="reaction-bar-${escapeHtml(postId)}" class="reaction-bar">
        ${reactionRows.map((r) => {
          const isActive = userEmojis.has(r.emoji);
          const activeClass = isActive ? ' is-active' : '';
          return `
          <button class="reaction-btn${activeClass}"
                  data-on:click="@post('/api/post/${escapeHtml(postId)}/react', { emoji: '${escapeHtml(r.emoji)}' })"
                  data-emoji="${escapeHtml(r.emoji)}">
            ${escapeHtml(r.emoji)} <span class="reaction-count">${r.count}</span>
          </button>`;
        }).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleReactionsFragment error:", err);
    return new Response(
      `<div id="reaction-bar-error" class="reaction-bar"><span class="ink-faint">Unable to load reactions.</span></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleNotificationsFragment(request: Request, env: Env): Promise<Response> {
  let user = null;
  try {
    const auth = createAuthFromEnv(env, undefined, new URL(request.url).origin);
    const session = await auth.api.getSession({ headers: request.headers });
    user = session?.user ?? null;
  } catch {
    user = null;
  }

  if (!user) {
    return new Response(
      `<div id="notification-list" class="notification-list"><p class="notification-empty"><a href="/account">Sign in</a> to view notifications.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }

  try {
    const url = new URL(request.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const db = createForumDb(env.DB);
    const notifRows = await getNotificationsByUserId(db, user.id, page);

    if (notifRows.length === 0) {
      return new Response(
        `<div id="notification-list" class="notification-list"><p class="notification-empty">No notifications yet.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const html = `
      <div id="notification-list" class="notification-list">
        ${notifRows.map((n: any) => {
          const unreadClass = n.isRead ? '' : ' is-unread';
          const timeAgo = formatRelativeTime(new Date(n.createdAt));
          const actorName = n.actor?.name ? escapeHtml(n.actor.name) : 'Someone';
          const message = n.referenceUrl
            ? `<a href="${escapeHtml(n.referenceUrl)}">${escapeHtml(n.message)}</a>`
            : escapeHtml(n.message);
          return `
          <article class="card notification-card${unreadClass}" id="notification-${n.id}">
            <p class="notification-message"><strong>${actorName}</strong> ${message}</p>
            <time class="notification-time" datetime="${new Date(n.createdAt).toISOString()}">${timeAgo}</time>
          </article>`;
        }).join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleNotificationsFragment error:", err);
    return new Response(
      `<div id="notification-list" class="notification-list"><p class="notification-empty">Unable to load notifications.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleSearchFragment(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") ?? "").trim();

    if (!query || query.length < 2) {
      return new Response(
        `<div id="search-results" class="search-results"><p class="search-empty">Enter at least 2 characters to search.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const db = createForumDb(env.DB);
    const [threadResults, postResults] = await Promise.all([
      searchThreads(db, query),
      searchPosts(db, query),
    ]);

    const hasThreads = threadResults.length > 0;
    const hasPosts = postResults.length > 0;

    if (!hasThreads && !hasPosts) {
      return new Response(
        `<div id="search-results" class="search-results"><p class="search-empty">No results found for &ldquo;${escapeHtml(query)}&rdquo;.</p></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const htmlSections: string[] = [];

    if (hasThreads) {
      htmlSections.push(`
        <section class="search-section" aria-labelledby="search-threads-h">
          <h3 id="search-threads-h">Threads (${threadResults.length})</h3>
          ${threadResults.map((t) => `
            <div class="search-result-item">
              <p class="search-result-title"><a href="/t/${escapeHtml(t.slug)}">${escapeHtml(t.title)}</a></p>
              <p class="search-result-meta">${escapeHtml(t.forum?.title ?? "Forum")} · by ${escapeHtml(t.author?.name ?? "Unknown")}</p>
            </div>
          `).join("\n")}
        </section>
      `);
    }

    if (hasPosts) {
      htmlSections.push(`
        <section class="search-section" aria-labelledby="search-posts-h">
          <h3 id="search-posts-h">Posts (${postResults.length})</h3>
          ${postResults.map((p) => {
            const excerpt = p.contentText.length > 200
              ? p.contentText.slice(0, 200) + "&hellip;"
              : p.contentText;
            return `
            <div class="search-result-item">
              <p class="search-result-title"><a href="/t/${escapeHtml(p.thread?.slug ?? "")}#post-${p.id}">${escapeHtml(p.thread?.title ?? "Thread")}</a></p>
              <p class="search-result-excerpt">${escapeHtml(excerpt)}</p>
              <p class="search-result-meta">by ${escapeHtml(p.author?.name ?? "Unknown")}</p>
            </div>`;
          }).join("\n")}
        </section>
      `);
    }

    const html = `
      <div id="search-results" class="search-results">
        ${htmlSections.join("\n")}
      </div>
    `;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleSearchFragment error:", err);
    return new Response(
      `<div id="search-results" class="search-results"><p class="search-error">Unable to complete search. Please try again.</p></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}

export async function handleThreadMetaFragment(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const thread = url.searchParams.get("thread");

    if (!thread) {
      return new Response(
        `<div id="thread-meta" data-init="$threadId=''; $threadSlug=''"></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    const db = createForumDb(env.DB);
    const resolved = (await getThreadById(db, thread)) ?? (await getThreadBySlug(db, thread));
    if (!resolved) {
      return new Response(
        `<div id="thread-meta" data-init="$threadId=''; $threadSlug=''"></div>`,
        { headers: { "Content-Type": "text/html" } }
      );
    }

    let isOwner = false;
    let isMod = false;
    try {
      const auth = createAuthFromEnv(env, undefined, url.origin);
      const session = await auth.api.getSession({ headers: request.headers });
      if (session?.user) {
        isOwner = resolved.authorId === session.user.id;
        const role = await getUserRole(db, session.user.id, resolved.forumId);
        isMod = roleLevel(role) >= roleLevel("moderator");
      }
    } catch {

    }

    const escapedTitle = escapeHtml(resolved.title);
    const signals = JSON.stringify({
      threadId: resolved.id,
      threadSlug: resolved.slug,
      threadTitle: escapedTitle,
      isLocked: resolved.isLocked,
      isPinned: resolved.isPinned,
      isArchived: resolved.isArchived,
      isOwner,
      isMod,
      editingTitle: false,
      newTitle: escapedTitle,
    });

    const html = `<div id="thread-meta" data-init="Object.assign($signals, ${signals})"></div>`;
    return new Response(html, { headers: { "Content-Type": "text/html" } });
  } catch (err) {
    console.error("handleThreadMetaFragment error:", err);
    return new Response(
      `<div id="thread-meta" data-init="$threadId=''; $threadSlug=''"></div>`,
      { headers: { "Content-Type": "text/html" } }
    );
  }
}
