-- Seed initial forum data (categories, forums, threads, posts)
-- Run with: bunx wrangler d1 execute sapling-auth --file=apps/forum/scripts/seed.sql --remote
--
-- Uses the existing user "Kong" (e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4) as author for all seed content.

-- ═══════════════════════════════════════════════════════════════════════════
-- Categories
-- ═══════════════════════════════════════════════════════════════════════════

INSERT OR IGNORE INTO categories (id, slug, title, description, sort_order) VALUES
  ('cat_general', 'general', 'General', 'General discussion, announcements, and off-topic chatter.', 1),
  ('cat_support', 'support', 'Support', 'Help, troubleshooting, and technical support.', 2),
  ('cat_feedback', 'feedback', 'Feedback', 'Feature requests, suggestions, and community feedback.', 3),
  ('cat_dev', 'dev', 'Development', 'Game development, modding, and technical discussions.', 4);

-- ═══════════════════════════════════════════════════════════════════════════
-- Forums
-- ═══════════════════════════════════════════════════════════════════════════

INSERT OR IGNORE INTO forums (id, category_id, title, slug, description, sort_order) VALUES
  -- General
  ('forum_announcements', 'cat_general', 'Announcements', 'announcements', 'Official announcements from the team.', 1),
  ('forum_general', 'cat_general', 'General Discussion', 'general', 'Chat about anything related to the game.', 2),
  ('forum_offtopic', 'cat_general', 'Off-Topic', 'offtopic', 'Anything not related to the game.', 3),

  -- Support
  ('forum_getting_started', 'cat_support', 'Getting Started', 'getting-started', 'New player? Start here for help.', 1),
  ('forum_technical', 'cat_support', 'Technical Support', 'technical', 'Bugs, crashes, and technical issues.', 2),
  ('forum_account', 'cat_support', 'Account & Billing', 'account', 'Account management, subscriptions, and billing questions.', 3),

  -- Feedback
  ('forum_feature_requests', 'cat_feedback', 'Feature Requests', 'feature-requests', 'Suggest new features and improvements.', 1),
  ('forum_beta', 'cat_feedback', 'Beta Feedback', 'beta', 'Share feedback about the beta version.', 2),

  -- Development
  ('forum_dev_diaries', 'cat_dev', 'Developer Diaries', 'dev-diaries', 'Behind-the-scenes looks at development.', 1),
  ('forum_modding', 'cat_dev', 'Modding', 'modding', 'Mod creation, tools, and resources.', 2);

-- ═══════════════════════════════════════════════════════════════════════════
-- Threads
-- ═══════════════════════════════════════════════════════════════════════════

INSERT OR IGNORE INTO threads (id, forum_id, author_id, title, slug, reply_count, view_count, is_pinned, created_at, updated_at, last_reply_at) VALUES
  -- Announcements (pinned)
  ('thread_announce_v1', 'forum_announcements', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Version 1.0 is now live!', 'v1-0-is-now-live',
   5, 342, 1, 1751025600000, 1751032800000, 1751032800000),

  ('thread_announce_roadmap', 'forum_announcements', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Community Roadmap --- What''s Coming Next', 'community-roadmap',
   12, 567, 1, 1750939200000, 1751022000000, 1751022000000),

  -- General Discussion
  ('thread_welcome', 'forum_general', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Welcome to the Rhodesian Front Community!', 'welcome-to-the-rhodesian-front-community',
   8, 891, 0, 1751025600000, 1751036400000, 1751036400000),

  ('thread_favorite_class', 'forum_general', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'What''s your favorite class and why?', 'whats-your-favorite-class',
   23, 1234, 0, 1750948800000, 1751035200000, 1751035200000),

  ('thread_screenshot', 'forum_general', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Share your best in-game screenshots!', 'share-your-best-screenshots',
   15, 756, 0, 1750862400000, 1751020800000, 1751020800000),

  -- Off-Topic
  ('thread_music', 'forum_offtopic', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'What music do you listen to while playing?', 'music-while-playing',
   31, 445, 0, 1750776000000, 1751019600000, 1751019600000),

  -- Getting Started
  ('thread_guide_beginner', 'forum_getting_started', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Complete Beginner''s Guide --- Tips & Tricks', 'beginners-guide-tips',
   7, 2103, 0, 1751025600000, 1751037600000, 1751037600000),

  ('thread_guide_combat', 'forum_getting_started', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Combat Mechanics Explained', 'combat-mechanics-explained',
   4, 1567, 0, 1750939200000, 1751034000000, 1751034000000),

  -- Technical Support
  ('thread_crash_mac', 'forum_technical', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Game crashes on startup --- Mac M1', 'crash-on-startup-mac-m1',
   3, 234, 0, 1750852800000, 1751026800000, 1751026800000),

  ('thread_fps_drop', 'forum_technical', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'FPS drops after latest patch', 'fps-drops-after-patch',
   9, 678, 0, 1750766400000, 1751023200000, 1751023200000),

  -- Feature Requests
  ('thread_dark_mode', 'forum_feature_requests', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Please add a dark mode toggle', 'dark-mode-toggle-request',
   14, 890, 0, 1750680000000, 1751031600000, 1751031600000),

  ('thread_guild_system', 'forum_feature_requests', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Guild / Clan system suggestion', 'guild-clan-system',
   6, 432, 0, 1750593600000, 1751024400000, 1751024400000),

  -- Developer Diaries
  ('thread_dev_diary_1', 'forum_dev_diaries', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Dev Diary #1: Building the Combat Engine', 'dev-diary-1-combat-engine',
   11, 1345, 0, 1751025600000, 1751038800000, 1751038800000),

  ('thread_dev_diary_2', 'forum_dev_diaries', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   'Dev Diary #2: Procedural World Generation', 'dev-diary-2-procedural-world',
   8, 987, 0, 1750939200000, 1751030400000, 1751030400000);

-- ═══════════════════════════════════════════════════════════════════════════
-- Posts
-- ═══════════════════════════════════════════════════════════════════════════

INSERT OR IGNORE INTO posts (id, thread_id, author_id, content_json, content_html, content_text, created_at, updated_at) VALUES

  -- Version 1.0 Announcement --- OP
  ('post_announce_v1_op', 'thread_announce_v1', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"We are thrilled to announce that Rhodesian Front v1.0 is officially live! This has been a long journey, and we could not have done it without this amazing community.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"New features include the complete combat overhaul, three new zones, a revamped crafting system, and much more. Check the patch notes for the full list.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>We are thrilled to announce that Rhodesian Front v1.0 is officially live! This has been a long journey, and we could not have done it without this amazing community.</p><p>New features include the complete combat overhaul, three new zones, a revamped crafting system, and much more. Check the patch notes for the full list.</p>',
   'We are thrilled to announce that Rhodesian Front v1.0 is officially live! This has been a long journey, and we could not have done it without this amazing community. New features include the complete combat overhaul, three new zones, a revamped crafting system, and much more.',
   1751025600000, 1751025600000),

  -- Version 1.0 Announcement --- Reply
  ('post_announce_v1_reply1', 'thread_announce_v1', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Congrats on the launch! Been playing since alpha and the progress is incredible.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Congrats on the launch! Been playing since alpha and the progress is incredible.</p>',
   'Congrats on the launch! Been playing since alpha and the progress is incredible.',
   1751029200000, 1751029200000),

  -- Roadmap --- OP
  ('post_roadmap_op', 'thread_announce_roadmap', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":1,"mode":"normal","style":"","text":"Here is what we are working on for the next few months:","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"1. Player housing system","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"2. PvP arenas","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"3. Trading post","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"4. Mobile companion app","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p><strong>Here is what we are working on for the next few months:</strong></p><ul><li>Player housing system</li><li>PvP arenas</li><li>Trading post</li><li>Mobile companion app</li></ul>',
   'Here is what we are working on for the next few months: 1. Player housing system 2. PvP arenas 3. Trading post 4. Mobile companion app',
   1750939200000, 1750939200000),

  -- Welcome thread --- OP
  ('post_welcome_op', 'thread_welcome', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Welcome, adventurers! Whether you are a veteran RPG player or completely new to the genre, we are glad to have you here. Feel free to introduce yourself in this thread!","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Welcome, adventurers! Whether you are a veteran RPG player or completely new to the genre, we are glad to have you here. Feel free to introduce yourself in this thread!</p>',
   'Welcome, adventurers! Whether you are a veteran RPG player or completely new to the genre, we are glad to have you here. Feel free to introduce yourself in this thread!',
   1751025600000, 1751025600000),

  -- Favorite class --- OP
  ('post_favorite_class_op', 'thread_favorite_class', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"I have been playing as a Sentinel and I love the balance of offense and defense. What class do you main and what makes it special for you?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>I have been playing as a Sentinel and I love the balance of offense and defense. What class do you main and what makes it special for you?</p>',
   'I have been playing as a Sentinel and I love the balance of offense and defense. What class do you main and what makes it special for you?',
   1750948800000, 1750948800000),

  -- Screenshot thread --- OP
  ('post_screenshot_op', 'thread_screenshot', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Found this amazing vista in the Crystal Peaks zone. Drop your best screenshots below!","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Found this amazing vista in the Crystal Peaks zone. Drop your best screenshots below!</p>',
   'Found this amazing vista in the Crystal Peaks zone. Drop your best screenshots below!',
   1750862400000, 1750862400000),

  -- Beginner''s Guide --- OP
  ('post_guide_op', 'thread_guide_beginner', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":1,"mode":"normal","style":"","text":"Welcome, new players! Here are some tips to get you started:","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Complete the tutorial thoroughly --- it rewards you with essential gear.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Join a guild early for the XP bonus and group content.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Save your gold for mount training at level 20.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Don''t skip crafting --- it''s the best way to get top-tier gear.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p><strong>Welcome, new players! Here are some tips to get you started:</strong></p><ul><li>Complete the tutorial thoroughly --- it rewards you with essential gear.</li><li>Join a guild early for the XP bonus and group content.</li><li>Save your gold for mount training at level 20.</li><li>Don''t skip crafting --- it''s the best way to get top-tier gear.</li></ul>',
   'Welcome, new players! Here are some tips to get you started: Complete the tutorial thoroughly --- it rewards you with essential gear. Join a guild early for the XP bonus and group content. Save your gold for mount training at level 20. Do not skip crafting --- it is the best way to get top-tier gear.',
   1751025600000, 1751025600000),

  -- Beginner''s Guide --- Reply
  ('post_guide_reply1', 'thread_guide_beginner', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Great tips! I would also add: explore every zone thoroughly. There are hidden quests everywhere!","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Great tips! I would also add: explore every zone thoroughly. There are hidden quests everywhere!</p>',
   'Great tips! I would also add: explore every zone thoroughly. There are hidden quests everywhere!',
   1751028000000, 1751028000000),

  -- Beginner''s Guide --- Reply 2
  ('post_guide_reply2', 'thread_guide_beginner', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Thanks for this! Just started yesterday and this is super helpful.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Thanks for this! Just started yesterday and this is super helpful.</p>',
   'Thanks for this! Just started yesterday and this is super helpful.',
   1751030400000, 1751030400000),

  -- Combat Mechanics --- OP
  ('post_combat_op', 'thread_guide_combat', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"The combat system in Rhodesian Front uses a hybrid of tab-targeting and action combat. Here is a breakdown of the core mechanics:","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Stamina management is key --- don''t spam dodge rolls.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Learn enemy attack patterns to time your parries.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Elemental weaknesses matter --- check your bestiary.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"listitem","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>The combat system in Rhodesian Front uses a hybrid of tab-targeting and action combat. Here is a breakdown of the core mechanics:</p><ul><li>Stamina management is key --- don''t spam dodge rolls.</li><li>Learn enemy attack patterns to time your parries.</li><li>Elemental weaknesses matter --- check your bestiary.</li></ul>',
   'The combat system in Rhodesian Front uses a hybrid of tab-targeting and action combat. Here is a breakdown of the core mechanics: Stamina management is key --- do not spam dodge rolls. Learn enemy attack patterns to time your parries. Elemental weaknesses matter --- check your bestiary.',
   1750939200000, 1750939200000),

  -- Dark Mode Request --- OP
  ('post_dark_mode_op', 'thread_dark_mode', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"The current light theme is fine during the day, but a dark mode would be much appreciated for those late-night grinding sessions! Anyone else want this?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>The current light theme is fine during the day, but a dark mode would be much appreciated for those late-night grinding sessions! Anyone else want this?</p>',
   'The current light theme is fine during the day, but a dark mode would be much appreciated for those late-night grinding sessions! Anyone else want this?',
   1750680000000, 1750680000000),

  -- Dev Diary #1 --- OP
  ('post_dev1_op', 'thread_dev_diary_1', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"In this first dev diary, I want to walk you through how we built the combat engine from the ground up. We knew early on that we wanted something that felt responsive and weighty.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1},{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"The key insight was using a rollback netcode model for PvP --- this ensures that even with high latency, the game feels smooth.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>In this first dev diary, I want to walk you through how we built the combat engine from the ground up. We knew early on that we wanted something that felt responsive and weighty.</p><p>The key insight was using a rollback netcode model for PvP --- this ensures that even with high latency, the game feels smooth.</p>',
   'In this first dev diary, I want to walk you through how we built the combat engine from the ground up. We knew early on that we wanted something that felt responsive and weighty. The key insight was using a rollback netcode model for PvP --- this ensures that even with high latency, the game feels smooth.',
   1751025600000, 1751025600000),

  -- Dev Diary #1 --- Reply
  ('post_dev1_reply1', 'thread_dev_diary_1', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Fascinating read! Rollback netcode is such a smart choice. Are you using GGPO or a custom implementation?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Fascinating read! Rollback netcode is such a smart choice. Are you using GGPO or a custom implementation?</p>',
   'Fascinating read! Rollback netcode is such a smart choice. Are you using GGPO or a custom implementation?',
   1751028000000, 1751028000000),

  -- Dev Diary #2 --- OP
  ('post_dev2_op', 'thread_dev_diary_2', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Today we are talking about procedural generation. Our world uses a multi-octave Perlin noise algorithm with biome blending to create seamless transitions between forests, deserts, and mountains.","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Today we are talking about procedural generation. Our world uses a multi-octave Perlin noise algorithm with biome blending to create seamless transitions between forests, deserts, and mountains.</p>',
   'Today we are talking about procedural generation. Our world uses a multi-octave Perlin noise algorithm with biome blending to create seamless transitions between forests, deserts, and mountains.',
   1750939200000, 1750939200000),

  -- FPS drop thread --- OP
  ('post_fps_op', 'thread_fps_drop', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Ever since the latest patch (v0.9.2), I have been experiencing significant FPS drops in the Crystal Peaks zone. Was getting solid 60fps before. Anyone else?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Ever since the latest patch (v0.9.2), I have been experiencing significant FPS drops in the Crystal Peaks zone. Was getting solid 60fps before. Anyone else?</p>',
   'Ever since the latest patch (v0.9.2), I have been experiencing significant FPS drops in the Crystal Peaks zone. Was getting solid 60fps before. Anyone else?',
   1750766400000, 1750766400000),

  -- Mac crash --- OP
  ('post_crash_op', 'thread_crash_mac', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"Game crashes immediately on launch on my MacBook Pro M1. I have tried reinstalling and verifying files. Any workarounds?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>Game crashes immediately on launch on my MacBook Pro M1. I have tried reinstalling and verifying files. Any workarounds?</p>',
   'Game crashes immediately on launch on my MacBook Pro M1. I have tried reinstalling and verifying files. Any workarounds?',
   1750852800000, 1750852800000),

  -- Music thread --- OP
  ('post_music_op', 'thread_music', 'e2avGe1kP550PaJ4LqQWM0ePm2Hfq6A4',
   '{"root":{"children":[{"children":[{"detail":0,"format":0,"mode":"normal","style":"","text":"I personally love listening to synthwave while grinding. Something about the beats just makes those farming sessions fly by. What about you all?","type":"text","version":1}],"direction":"ltr","format":"","indent":0,"type":"paragraph","version":1}],"direction":"ltr","format":"","indent":0,"type":"root","version":1}}',
   '<p>I personally love listening to synthwave while grinding. Something about the beats just makes those farming sessions fly by. What about you all?</p>',
   'I personally love listening to synthwave while grinding. Something about the beats just makes those farming sessions fly by. What about you all?',
   1750776000000, 1750776000000);

-- ═══════════════════════════════════════════════════════════════════════════
-- Update forum counters to match seed data
-- ═══════════════════════════════════════════════════════════════════════════

UPDATE forums SET thread_count = 2, post_count = 3, last_post_at = 1751032800000, last_thread_id = 'thread_announce_v1' WHERE id = 'forum_announcements';
UPDATE forums SET thread_count = 3, post_count = 3, last_post_at = 1751036400000, last_thread_id = 'thread_welcome' WHERE id = 'forum_general';
UPDATE forums SET thread_count = 1, post_count = 1, last_post_at = 1751019600000, last_thread_id = 'thread_music' WHERE id = 'forum_offtopic';
UPDATE forums SET thread_count = 2, post_count = 4, last_post_at = 1751037600000, last_thread_id = 'thread_guide_beginner' WHERE id = 'forum_getting_started';
UPDATE forums SET thread_count = 2, post_count = 2, last_post_at = 1751026800000, last_thread_id = 'thread_crash_mac' WHERE id = 'forum_technical';
UPDATE forums SET thread_count = 0, post_count = 0 WHERE id = 'forum_account';
UPDATE forums SET thread_count = 2, post_count = 1, last_post_at = 1751031600000, last_thread_id = 'thread_dark_mode' WHERE id = 'forum_feature_requests';
UPDATE forums SET thread_count = 0, post_count = 0 WHERE id = 'forum_beta';
UPDATE forums SET thread_count = 2, post_count = 3, last_post_at = 1751038800000, last_thread_id = 'thread_dev_diary_1' WHERE id = 'forum_dev_diaries';
UPDATE forums SET thread_count = 0, post_count = 0 WHERE id = 'forum_modding';
