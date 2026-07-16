
export { createForumDb } from "./db/client";
export type { ForumDb } from "./db/client";

export {
  getAllForums,
  getForumsByCategorySlug,
  getForumBySlug,
  createForum,
  updateForum,
} from "./db/forums";

export {
  getThreadsByForumSlug,
  getThreadBySlug,
  getThreadById,
  createThread,
  createThreadWithUniqueSlug,
  updateThreadFields,
  moveThread,
} from "./db/threads";

export {
  getPostsByThreadSlug,
  getPostById,
  createPost,
  editPost,
  softDeletePost,
} from "./db/posts";

export {
  getReactionsForPost,
  getUserReactionsForPost,
  toggleReaction,
} from "./db/reactions";

export {
  getNotificationsByUserId,
  getUnreadNotificationCount,
  markNotificationRead,
  createNotification,
} from "./db/notifications";

export {
  searchThreads,
  searchPosts,
  searchThreadsLegacy,
  searchPostsLegacy,
} from "./db/search";
export type { ThreadSearchRow, PostSearchRow } from "./db/search";

export { ROLE_LEVELS, roleLevel, getUserRole } from "./db/roles";

export { getUserById, toggleBookmark, updateUserSettings, insertModerationLog } from "./db/misc";
