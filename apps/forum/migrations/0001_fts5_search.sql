-- FTS5 Search Virtual Tables + Triggers
-- Migration 0001: adds full-text search capability via SQLite FTS5.
--
-- Creates contentless FTS5 virtual tables that index:
--   - threads.title → searchable in thread titles
--   - posts.content_text → searchable in post body text
--   - users.name → searchable in user names
--
-- Triggers on INSERT/UPDATE/DELETE keep the FTS indexes in sync with the
-- source tables automatically (no application-level changes needed).
--
-- The UNINDEXED columns store the source row's text ID for JOINs back to
-- the main tables during query time.
--
-- See: https://www.sqlite.org/fts5.html

-- ---------------------------------------------------------------------------
-- Threads FTS
-- ---------------------------------------------------------------------------

CREATE VIRTUAL TABLE IF NOT EXISTS threads_fts USING fts5(
  title,
  thread_id UNINDEXED,
  content=''
);

CREATE TRIGGER IF NOT EXISTS threads_ai AFTER INSERT ON threads BEGIN
  INSERT INTO threads_fts (rowid, title, thread_id)
  VALUES (new.rowid, new.title, new.id);
END;

CREATE TRIGGER IF NOT EXISTS threads_ad AFTER DELETE ON threads BEGIN
  INSERT INTO threads_fts(threads_fts, rowid, title, thread_id)
  VALUES ('delete', old.rowid, old.title, old.id);
END;

CREATE TRIGGER IF NOT EXISTS threads_au AFTER UPDATE ON threads BEGIN
  INSERT INTO threads_fts(threads_fts, rowid, title, thread_id)
  VALUES ('delete', old.rowid, old.title, old.id);
  INSERT INTO threads_fts (rowid, title, thread_id)
  VALUES (new.rowid, new.title, new.id);
END;

-- ---------------------------------------------------------------------------
-- Posts FTS
-- ---------------------------------------------------------------------------

CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
  content_text,
  post_id UNINDEXED,
  thread_id UNINDEXED,
  content=''
);

CREATE TRIGGER IF NOT EXISTS posts_ai AFTER INSERT ON posts BEGIN
  INSERT INTO posts_fts (rowid, content_text, post_id, thread_id)
  VALUES (new.rowid, new.content_text, new.id, new.thread_id);
END;

CREATE TRIGGER IF NOT EXISTS posts_ad AFTER DELETE ON posts BEGIN
  INSERT INTO posts_fts(posts_fts, rowid, content_text, post_id, thread_id)
  VALUES ('delete', old.rowid, old.content_text, old.id, old.thread_id);
END;

CREATE TRIGGER IF NOT EXISTS posts_au AFTER UPDATE ON posts BEGIN
  INSERT INTO posts_fts(posts_fts, rowid, content_text, post_id, thread_id)
  VALUES ('delete', old.rowid, old.content_text, old.id, old.thread_id);
  INSERT INTO posts_fts (rowid, content_text, post_id, thread_id)
  VALUES (new.rowid, new.content_text, new.id, new.thread_id);
END;

-- ---------------------------------------------------------------------------
-- Users FTS (for name search in user mentions, etc.)
-- ---------------------------------------------------------------------------

CREATE VIRTUAL TABLE IF NOT EXISTS users_fts USING fts5(
  name,
  user_id UNINDEXED,
  content=''
);

CREATE TRIGGER IF NOT EXISTS users_ai AFTER INSERT ON users BEGIN
  INSERT INTO users_fts (rowid, name, user_id)
  VALUES (new.rowid, new.name, new.id);
END;

CREATE TRIGGER IF NOT EXISTS users_ad AFTER DELETE ON users BEGIN
  INSERT INTO users_fts(users_fts, rowid, name, user_id)
  VALUES ('delete', old.rowid, old.name, old.id);
END;

CREATE TRIGGER IF NOT EXISTS users_au AFTER UPDATE ON users BEGIN
  INSERT INTO users_fts(users_fts, rowid, name, user_id)
  VALUES ('delete', old.rowid, old.name, old.id);
  INSERT INTO users_fts (rowid, name, user_id)
  VALUES (new.rowid, new.name, new.id);
END;

-- ---------------------------------------------------------------------------
-- Initial population for existing data
-- ---------------------------------------------------------------------------
-- Populate threads_fts from all existing threads
INSERT INTO threads_fts (rowid, title, thread_id)
  SELECT rowid, title, id FROM threads;

-- Populate posts_fts from all existing (non-deleted) posts
INSERT INTO posts_fts (rowid, content_text, post_id, thread_id)
  SELECT rowid, content_text, id, thread_id FROM posts WHERE is_deleted = 0;

-- Populate users_fts from all existing users
INSERT INTO users_fts (rowid, name, user_id)
  SELECT rowid, name, id FROM users;
