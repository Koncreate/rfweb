-- Seed initial forum data.
-- Run with: wrangler d1 execute sapling-auth --file=./scripts/seed.sql

INSERT INTO categories (id, slug, title, description, sort_order) VALUES
  ('cat_general', 'general', 'General', 'General discussion and announcements.', 1),
  ('cat_support', 'support', 'Support', 'Help and support questions.', 2);

INSERT INTO forums (id, category_id, title, slug, description, sort_order) VALUES
  ('forum_general', 'cat_general', 'General Discussion', 'general', 'General discussion and announcements.', 1),
  ('forum_support', 'cat_support', 'Support', 'support', 'Help and support questions.', 2);
