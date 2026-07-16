# Forum Project Technical Specification

**Version:** 0.1
**Status:** Draft
**Date:** 2026-07-14

---

## 1. Overview

The Forum is a separate Cloudflare Pages project that shares authentication with the existing `rfweb` project. It is built HTML-first: the server renders complete HTML pages and HTML fragments, and Datastar handles client-side reactivity and SSE-based real-time updates.

### Core principles

- HTML is the API.
- The server owns all business state.
- GET returns resources; POST expresses commands.
- No JSON APIs for UI consumption.
- No client-side SPA framework.
- Real-time updates via Datastar SSE.

---

## 2. Technology Stack

| Layer | Choice |
|-------|--------|
| Runtime | Cloudflare Pages Functions (Hono) |
| Language | TypeScript / Bun |
| Frontend | Native HTML + Datastar |
| Styling | Shared `brand.css` tokens + plain CSS |
| Auth | Better Auth (shared D1 + KV with `rfweb`) |
| Database | Cloudflare D1 (SQLite) |
| Search | SQLite FTS5 |
| File uploads | UploadThing |
| Editor | Lexical (loaded only for create/edit) |
| Real-time | Datastar SSE |

---

## 3. Static-First Hosting

The Forum starts as a **static site**: HTML pages are generated at build time and served as static files from Cloudflare Pages. Dynamic data is loaded lazily by Datastar via small API endpoints.

### Why static-first?

- **Fast cold starts**: no per-request rendering for the page shell.
- **Cheap to host**: static files are cached at Cloudflare's edge.
- **Progressive enhancement**: the page works without JavaScript; Datastar adds interactivity.
- **Easy to evolve**: later, any route can be moved to a Pages Function if it needs server-side rendering.

### What is static vs dynamic?

| Static (build time) | Dynamic (runtime) |
|---|---|
| Page shell (`<html>`, `<head>`, header, footer) | Post lists and posts |
| Category / forum / thread metadata (title, breadcrumbs) | Reactions |
| Empty containers for lazy content | Search results |
| CSS and JS assets | Real-time SSE updates |
| Auth state is not known at build time | Current user fetched lazily |

### Build output

```text
public/
├── index.html
├── forums.html
├── f/
│   └── index.html              # forum list placeholder (or generated per forum)
├── t/
│   └── index.html              # thread placeholder
├── search.html
├── account.html
├── 404.html
├── brand.css
└── forum.js
```

### Lazy-loading API endpoints

Static pages fetch data from these fragment endpoints:

| Endpoint | Returns |
|---|---|
| `GET /api/fragments/header` | Header HTML with current user state |
| `GET /api/fragments/forums` | List of forums |
| `GET /api/fragments/threads?forum=:slug&page=:n` | List of threads |
| `GET /api/fragments/posts?thread=:slug&page=:n` | List of posts |
| `GET /api/fragments/reactions?post=:id` | Reaction bar for a post |
| `GET /api/search?q=:query` | Search results HTML |

These endpoints return HTML fragments, not JSON. Datastar patches them into the static shell.

---

## 4. Domain & Auth Strategy

- Main site: `rfweb.example.com`
- Forum: `forum.example.com`
- Both projects bind to the **same D1 database** (`sapling-auth`) and **same KV namespace**.
- Better Auth issues the session cookie scoped to `.example.com` via `crossSubDomainCookies`.
- The Forum reads the session cookie and queries the shared `sessions` / `users` tables directly.

### Shared auth code

The Forum project imports or copies:

- `src/auth/index.ts` — `createAuth` factory
- `src/db/auth.schema.ts` — Better Auth tables (`users`, `sessions`, `accounts`, `verifications`)

### Forum-specific auth middleware

Because the Forum is static-first, the current user is not known at build time. Instead, a small Pages Function endpoint reads the session cookie and returns an fragment with the user state.

```ts
// functions/api/auth/fragment.ts
import { createAuth } from "../../../src/auth";

export async function onRequestGet({ request, env }: EventContext<Env>) {
  const auth = createAuth(
    { DB: env.DB, KV: env.KV },
    request.cf as any,
    new URL(request.url).origin
  );

  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const user = session?.user ?? null;

  return new Response(renderUserFragment(user), {
    headers: { "Content-Type": "text/html" },
  });
}
```

The static page loads this fragment via Datastar:

```html
<div id="user-state" data-init="@get('/api/fragments/user')">
  <a href="/account">Sign in</a>
</div>
```

For command routes (POST), the same middleware validates the session before executing the command.

---

## 4. Database Schema

Forum tables extend the existing `auth.schema.ts` tables. All timestamps are stored as milliseconds (`integer({ mode: "timestamp_ms" })`) to match the existing schema.

### 4.1 Categories

Top-level organization units.

```ts
export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
});
```

### 4.2 Forums

Forums belong to a category and can be nested via `parent_id`.

```ts
export const forums = sqliteTable("forums", {
  id: text("id").primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  parentId: text("parent_id").references(() => forums.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0).notNull(),
  threadCount: integer("thread_count").default(0).notNull(),
  postCount: integer("post_count").default(0).notNull(),
  lastPostAt: integer("last_post_at", { mode: "timestamp_ms" }),
  lastPostId: text("last_post_id"),
  lastThreadId: text("last_thread_id"),
  isLocked: integer("is_locked", { mode: "boolean" }).default(false).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
});
```

### 4.3 Threads

```ts
export const threads = sqliteTable("threads", {
  id: text("id").primaryKey(),
  forumId: text("forum_id")
    .notNull()
    .references(() => forums.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  replyCount: integer("reply_count").default(0).notNull(),
  viewCount: integer("view_count").default(0).notNull(),
  isLocked: integer("is_locked", { mode: "boolean" }).default(false).notNull(),
  isPinned: integer("is_pinned", { mode: "boolean" }).default(false).notNull(),
  isArchived: integer("is_archived", { mode: "boolean" }).default(false).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
  lastReplyAt: integer("last_reply_at", { mode: "timestamp_ms" }),
});
```

### 4.4 Posts

Posts are the content of a thread. Replies are flat (chronological), but a post can reference another post via `reply_to_id` for quoting.

```ts
export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  threadId: text("thread_id")
    .notNull()
    .references(() => threads.id, { onDelete: "cascade" }),
  replyToId: text("reply_to_id").references(() => posts.id, { onDelete: "set null" }),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  contentJson: text("content_json").notNull(), // Lexical JSON
  contentHtml: text("content_html").notNull(),  // Sanitized HTML cache
  contentText: text("content_text").notNull(),  // Plain text for FTS
  revision: integer("revision").default(1).notNull(),
  isDeleted: integer("is_deleted", { mode: "boolean" }).default(false).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
  editedAt: integer("edited_at", { mode: "timestamp_ms" }),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
});
```

### 4.5 Reactions

```ts
export const reactions = sqliteTable("reactions", {
  id: text("id").primaryKey(),
  postId: text("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  emoji: text("emoji").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [
  uniqueIndex("reactions_post_user_emoji_idx").on(table.postId, table.userId, table.emoji),
]);
```

### 4.6 Bookmarks

```ts
export const bookmarks = sqliteTable("bookmarks", {
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  threadId: text("thread_id")
    .notNull()
    .references(() => threads.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [uniqueIndex("bookmarks_user_thread_idx").on(table.userId, table.threadId)]);
```

### 4.7 Notifications

```ts
export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  actorId: text("actor_id").references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // reply, mention, quote, reaction, moderator_action
  referenceUrl: text("reference_url"),
  referenceId: text("reference_id"),
  message: text("message").notNull(),
  isRead: integer("is_read", { mode: "boolean" }).default(false).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [index("notifications_user_idx").on(table.userId)]);
```

### 4.8 Moderation Logs

```ts
export const moderationLogs = sqliteTable("moderation_logs", {
  id: text("id").primaryKey(),
  moderatorId: text("moderator_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  actionType: text("action_type").notNull(), // lock, unlock, sticky, pin, archive, move, merge, split, soft_delete, restore, ban, suspend, shadow_hide
  targetType: text("target_type").notNull(), // thread, post, user
  targetId: text("target_id").notNull(),
  reason: text("reason"),
  metadata: text("metadata"), // JSON
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
});
```

### 4.9 User Roles

```ts
export const userRoles = sqliteTable("user_roles", {
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // guest, member, trusted, moderator, administrator
  forumId: text("forum_id").references(() => forums.id, { onDelete: "cascade" }), // null = global role
  grantedBy: text("granted_by").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [uniqueIndex("user_roles_user_forum_idx").on(table.userId, table.forumId)]);
```

### 4.10 FTS5 Virtual Tables

```sql
CREATE VIRTUAL TABLE IF NOT EXISTS threads_fts USING fts5(
  title,
  thread_id UNINDEXED,
  content_rowid=rowid
);

CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
  content_text,
  post_id UNINDEXED,
  thread_id UNINDEXED,
  content_rowid=rowid
);

CREATE VIRTUAL TABLE IF NOT EXISTS users_fts USING fts5(
  name,
  user_id UNINDEXED,
  content_rowid=rowid
);
```

Triggers keep FTS indexes in sync on insert/update/delete.

---

## 5. Routes

### 5.1 Static Pages (generated at build time)

| File | Route | Description |
|---|---|---|
| `public/index.html` | `/` | Forum index with lazy-loaded categories |
| `public/forums.html` | `/forums` | All forums list |
| `public/f/index.html` | `/f/:forumSlug` | Forum page shell (threads loaded lazily) |
| `public/t/index.html` | `/t/:threadSlug` | Thread page shell (posts loaded lazily) |
| `public/search.html` | `/search` | Search page shell |
| `public/account.html` | `/account` | Account/settings shell |
| `public/404.html` | `/*` | 404 page |

### 5.2 Fragment Routes (GET → HTML fragment)

| Route | Auth | Description |
|-------|------|-------------|
| `GET /api/fragments/header` | Public | Header with auth state |
| `GET /api/fragments/categories` | Public | Category list |
| `GET /api/fragments/forums` | Public | Forum list |
| `GET /api/fragments/threads?forum=:slug&page=:n` | Public | Thread list for a forum |
| `GET /api/fragments/posts?thread=:slug&page=:n` | Public | Post list for a thread |
| `GET /api/fragments/reactions?post=:id` | Public | Reaction bar for a post |
| `GET /api/fragments/notifications` | Auth | Notification badge/list |
| `GET /api/search?q=:query` | Public | Search results HTML |
| `GET /api/fragments/user` | Public | Current user state |

### 5.3 Command Routes (POST → Datastar patch or redirect)

| Route | Auth | Description |
|-------|------|-------------|
| `POST /api/forum` | Admin | Create a new forum |
| `POST /api/forum/:id/edit` | Admin/Mod | Edit forum |
| `POST /api/thread` | Member+ | Create a new thread |
| `POST /api/thread/:id/reply` | Member+ | Reply to a thread |
| `POST /api/thread/:id/edit` | Owner/Mod | Edit thread title/pin/lock |
| `POST /api/thread/:id/lock` | Mod | Lock thread |
| `POST /api/thread/:id/pin` | Mod | Pin thread |
| `POST /api/thread/:id/move` | Mod | Move thread to another forum |
| `POST /api/thread/:id/delete` | Owner/Mod | Soft delete thread |
| `POST /api/post/:id/edit` | Owner/Mod | Edit post |
| `POST /api/post/:id/delete` | Owner/Mod | Soft delete post |
| `POST /api/post/:id/react` | Member+ | Toggle reaction |
| `POST /api/bookmark` | Member+ | Toggle bookmark |
| `POST /api/notification/:id/read` | Auth | Mark notification read |
| `POST /api/settings` | Auth | Update settings |
| `POST /api/search` | Public | Execute search (returns HTML fragment) |

### 5.4 SSE Routes

| Route | Auth | Description |
|-------|------|-------------|
| `GET /api/sse/notifications` | Auth | Real-time notification stream |
| `GET /api/sse/thread/:id` | Public | Real-time thread updates (new posts, edits, reactions) |

---

## 6. Components

### 6.1 Layout Components

| Component | File | Purpose |
|-----------|------|---------|
| `PageShell` | `src/ui/layout.ts` | Base HTML document, loads CSS/JS |
| `Header` | `src/ui/header.ts` | Logo, nav, search, auth/user menu |
| `Footer` | `src/ui/footer.ts` | Copyright, links |
| `Sidebar` | `src/ui/sidebar.ts` | Categories, recent threads, stats |
| `Breadcrumbs` | `src/ui/breadcrumbs.ts` | Category > Forum > Thread |

### 6.2 Forum Components

| Component | File | Purpose |
|-----------|------|---------|
| `CategoryCard` | `src/ui/components/category.ts` | Category title + forum list |
| `ForumRow` | `src/ui/components/forum.ts` | Forum title, description, stats |
| `ThreadRow` | `src/ui/components/thread.ts` | Thread title, author, reply count, last reply |
| `ThreadList` | `src/ui/components/thread.ts` | Paginated list of ThreadRow |
| `Pagination` | `src/ui/components/pagination.ts` | Page numbers |
| `PostCard` | `src/ui/components/post.ts` | Single post with author, content, actions |
| `PostList` | `src/ui/components/post.ts` | List of PostCard |
| `ReplyForm` | `src/ui/components/reply-form.ts` | Textarea + submit for new posts |
| `EditorLoader` | `src/ui/components/editor.ts` | Loads Lexical only when needed |
| `ReactionBar` | `src/ui/components/reaction.ts` | Emoji reaction buttons |
| `NotificationBadge` | `src/ui/components/notification.ts` | Bell icon with unread count |
| `NotificationList` | `src/ui/components/notification.ts` | List of notifications |
| `UserChip` | `src/ui/components/user.ts` | Avatar + name |
| `UserMenu` | `src/ui/components/user.ts` | Dropdown for logged-in user |
| `SearchForm` | `src/ui/components/search.ts` | Search input |
| `SearchResults` | `src/ui/components/search.ts` | Results list |
| `ModerationActions` | `src/ui/components/moderation.ts` | Lock/pin/delete buttons |

---

## 7. Datastar Patterns

### 7.1 Lazy Loading Posts

The thread page is a static shell. The post list is fetched lazily when the page loads:

```html
<!-- public/t/index.html (static shell) -->
<main data-signals="{threadSlug: 'my-thread-slug', page: 1}">
  <h1>My Thread Title</h1>

  <div id="post-list"
       data-init="@get('/api/fragments/posts?thread=' + $threadSlug + '&page=' + $page)">
    <p>Loading posts...</p>
  </div>

  <button id="load-more"
          data-show="$page > 0"
          data-on:click="@get('/api/fragments/posts?thread=' + $threadSlug + '&page=' + $page)">
    Load more
  </button>
</main>
```

Server returns the first page of posts:

```
event: datastar-patch-elements
data: selector #post-list
data: elements <div id="post-list">...posts...</div>
```

### 7.2 Load More Posts

When the user clicks "Load more", the server appends the next page to the existing list using `mode: append`:

```
event: datastar-patch-elements
data: selector #post-list
data: mode append
data: elements <article>...</article><article>...</article>

event: datastar-patch-signals
data: signals {"page": 2}
```

When the last page is reached, the server removes the load-more button:

```
event: datastar-patch-elements
data: selector #load-more
data: mode remove
```

### 7.3 Lazy Loading Thread List

Forum pages use the same pattern:

```html
<div id="thread-list"
     data-init="@get('/api/fragments/threads?forum=' + $forumSlug)">
  <p>Loading threads...</p>
</div>
```

### 7.4 Lazy Loading User State

The header and auth-dependent UI are loaded lazily so the static page can be cached without leaking user-specific data:

```html
<header id="forum-header" data-init="@get('/api/fragments/header')">
  <a href="/" class="brand">Forum</a>
  <span>Loading...</span>
</header>
```

Server returns the header fragment with the current user state:

```
event: datastar-patch-elements
data: selector #forum-header
data: elements <header id="forum-header">...user menu or sign-in link...</header>
```

### 7.5 Global Signals

Each page initializes a small set of UI signals:

```html
<div data-signals="{
  user: null,
  isLoading: false,
  isSidebarOpen: false,
  isSearchOpen: false,
  replyDraft: '',
  activeModal: null
}">
```

### 7.6 Reply Without Page Reload

```html
<form data-on:submit__prevent="@post('/api/thread/123/reply')">
  <textarea data-bind="$replyDraft" name="content" required></textarea>
  <button type="submit" data-attr="{'disabled': $isLoading}">Post reply</button>
</form>
```

Server returns:

```
event: datastar-patch-elements
data: elements <div id="post-list">...new post + existing posts...</div>

event: datastar-patch-signals
data: signals {"replyDraft": ""}
```

### 7.7 Real-Time Thread Updates

```html
<div data-init="new EventSource('/api/sse/thread/my-thread-slug').onmessage = ...">
  <!-- Datastar SSE auto-handles incoming patches -->
</div>
```

Server pushes on new post:

```
event: datastar-patch-elements
data: elements <div id="post-list">...</div>

event: datastar-patch-elements
data: elements <span id="reply-count">42</span>

event: datastar-patch-elements
data: elements <span id="last-reply">2 minutes ago</span>
```

### 7.8 Reaction Toggle

```html
<button data-on:click="@post('/api/post/456/react')">
  <span id="reaction-456">👍 12</span>
</button>
```

Server returns:

```
event: datastar-patch-elements
data: elements <span id="reaction-456">👍 13</span>
```

### 7.9 Search Debounce

```html
<input
  type="search"
  data-bind="$query"
  data-on:input__debounce_300ms="@get('/api/search?q=' + $query)"
  placeholder="Search threads and posts..."
>
<div id="search-results"></div>
```

---

## 8. File Structure

```text
apps/forum/
├── scripts/
│   └── build.ts                 # Static HTML build script
├── functions/
│   └── [[path]].ts              # Pages Functions: fragments + commands + SSE
├── src/
│   ├── auth/
│   │   ├── index.ts             # createAuth factory (shared with rfweb)
│   │   └── middleware.ts        # session validation for commands
│   ├── db/
│   │   ├── auth.schema.ts       # shared Better Auth tables
│   │   ├── forum.schema.ts      # forum-specific tables
│   │   └── index.ts             # drizzle client
│   ├── pages/                   # static page generators
│   │   ├── index.ts
│   │   ├── forums.ts
│   │   ├── forum.ts
│   │   ├── thread.ts
│   │   ├── search.ts
│   │   ├── account.ts
│   │   └── shared.ts            # PageShell, header, footer
│   ├── fragments/               # HTML fragment generators
│   │   ├── header.ts
│   │   ├── categories.ts
│   │   ├── forums.ts
│   │   ├── threads.ts
│   │   ├── posts.ts
│   │   ├── reactions.ts
│   │   ├── notifications.ts
│   │   ├── search.ts
│   │   └── user.ts
│   ├── components/              # reusable UI parts
│   │   ├── category.ts
│   │   ├── forum.ts
│   │   ├── thread.ts
│   │   ├── post.ts
│   │   ├── reply-form.ts
│   │   ├── reaction.ts
│   │   ├── notification.ts
│   │   ├── user.ts
│   │   ├── search.ts
│   │   ├── pagination.ts
│   │   ├── breadcrumbs.ts
│   │   ├── sidebar.ts
│   │   ├── editor.ts
│   │   └── moderation.ts
│   ├── routes/
│   │   ├── index.ts             # Hono app setup
│   │   ├── fragments.ts         # GET fragment routes
│   │   ├── commands.ts          # POST command routes
│   │   └── sse.ts               # SSE streams
│   ├── lib/
│   │   ├── html.ts              # HTML escaping helpers
│   │   ├── slug.ts              # slug generation
│   │   ├── sanitize.ts          # HTML sanitization
│   │   ├── search.ts            # FTS5 helpers
│   │   └── uploadthing.ts       # UploadThing client
│   └── types.ts                 # shared TypeScript types
├── public/                      # build output
│   ├── index.html
│   ├── forums.html
│   ├── f/
│   │   └── index.html
│   ├── t/
│   │   └── index.html
│   ├── search.html
│   ├── account.html
│   ├── 404.html
│   ├── _headers
│   ├── _routes.json
│   ├── brand.css
│   └── forum.js
├── migrations/
│   └── 0000_forum_init.sql
├── wrangler.jsonc
├── package.json
├── drizzle.config.ts
└── README.md
```

---

## 9. Security

| Concern | Implementation |
|---------|----------------|
| Auth | Shared Better Auth session cookie (HttpOnly, Secure, SameSite=Lax) |
| CSRF | SameSite=Lax + CSRF tokens for mutations |
| CSP | Strict CSP in `public/_headers` |
| XSS | HTML sanitize all user content before rendering |
| SQL Injection | Use Drizzle ORM parameterized queries |
| Rate limiting | Better Auth rate limit + Cloudflare rate rules |
| Turnstile | Protect register, login, thread create, reply, contact |
| File uploads | UploadThing handles validation; never touch Worker |

---

## 10. Build Process

The build script generates static HTML shells from TypeScript templates, similar to the existing `rfweb` project.

```ts
// scripts/build.ts
import { writeFileSync, mkdirSync } from "fs";
import { indexPage } from "../src/pages/index";
import { forumsPage } from "../src/pages/forums";
import { forumPage } from "../src/pages/forum";
import { threadPage } from "../src/pages/thread";
import { searchPage } from "../src/pages/search";
import { accountPage } from "../src/pages/account";
import { NOT_FOUND_HTML } from "./errorPages";
import { forumCSS } from "../src/styles/forum";

mkdirSync("public", { recursive: true });
mkdirSync("public/f", { recursive: true });
mkdirSync("public/t", { recursive: true });

writeFileSync("public/index.html", indexPage);
writeFileSync("public/forums.html", forumsPage);
writeFileSync("public/f/index.html", forumPage);
writeFileSync("public/t/index.html", threadPage);
writeFileSync("public/search.html", searchPage);
writeFileSync("public/account.html", accountPage);
writeFileSync("public/404.html", NOT_FOUND_HTML);

writeFileSync("public/brand.css", forumCSS);

console.log("Forum build complete — public/ populated");
```

Static pages contain placeholders that Datastar populates at runtime.

---

## 11. Deployment

### 11.1 Wrangler configuration

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "rfweb-forum",
  "pages_build_output_dir": "public",
  "compatibility_date": "2026-07-13",
  "compatibility_flags": ["nodejs_compat"],

  "vars": {
    "SUCCESS_REDIRECT_URL": "https://forum.example.com/account"
  },

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "sapling-auth",
      "database_id": "5b8db4e9-db3e-4437-948b-0bcdf166d6a2"
    }
  ],

  "kv_namespaces": [
    {
      "binding": "KV",
      "id": "b9fb96ad3c554f74b807b1dbb3051c95"
    }
  ]
}
```

### 11.2 DNS

Add a `forum` CNAME record pointing to the Forum Pages project.

### 11.3 Validation checklist

- [ ] Sign in on main site
- [ ] Visit forum subdomain
- [ ] Confirm user is recognized (avatar/name in header)
- [ ] Create a thread
- [ ] Reply to a thread
- [ ] Receive real-time SSE update in second browser
- [ ] Search returns results
- [ ] Notifications update in real-time

---

## 12. Decisions

The following decisions finalize the Forum architecture and schema:

### 1. Replies: Flat with optional quoting

**Decision:** Replies are **flat** (chronological), not nested.

Flat threads are simpler to paginate and lazy-load. Real-time SSE updates only need to append new posts to the bottom of the list. A `reply_to_id` column allows a post to reference another post for quoting, without fragmenting the conversation into nested trees.

### 2. Styling: Shared `brand.css` + forum-specific overrides

**Decision:** The Forum uses the same `brand.css` tokens as the main site, plus a small `forum.css` for forum-specific layouts.

This keeps colors, typography, and surface tokens consistent across both projects while allowing dense forum UI (post cards, thread lists, breadcrumbs) to be styled separately.

### 3. Thread slugs: Globally unique

**Decision:** Thread slugs are **globally unique**.

Thread URLs are `/t/:threadSlug`. Global uniqueness keeps URLs short and stable, even if a thread is moved between forums. The schema already enforces this via `slug: text("slug").notNull().unique()`.

### 4. Notifications: In-app only for v1

**Decision:** Notifications are **in-app only** for the first version.

Email notifications add operational complexity (email provider, bounce handling, unsubscribe tokens, HTML email templates). The real-time SSE notification stream fits the Datastar architecture and keeps the system self-contained. Email can be added later.

### 5. Database: Same D1 database

**Decision:** Forum tables live in the **same `sapling-auth` D1 database** as the auth tables.

This allows native SQLite `JOIN`s and foreign keys between forum tables and `users`. It also simplifies migrations and backups. A separate database would make joins impossible and require N+1 fetches across bindings.

---

## 13. Finalized Schema Summary

The Forum extends the existing `auth.schema.ts` with the following tables:

- `categories` — top-level organization
- `forums` — discussion forums, optionally nested via `parent_id`
- `threads` — conversation threads, globally unique slugs
- `posts` — flat chronological posts with optional `reply_to_id`
- `reactions` — emoji reactions on posts
- `bookmarks` — user-saved threads
- `notifications` — in-app notifications
- `moderation_logs` — moderation audit trail
- `user_roles` — per-user/global roles
- `threads_fts`, `posts_fts`, `users_fts` — FTS5 virtual tables for search

All timestamps use `integer({ mode: "timestamp_ms" })` to match the existing auth schema. Foreign keys reference the shared `users` table.

---

## 14. Open Questions

No open questions remain. The schema and architecture are finalized pending implementation.
