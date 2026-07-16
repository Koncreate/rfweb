import { defineConfig } from "drizzle-kit";

export default defineConfig({
  // Use the forum-only schema for migrations so generated SQL only touches
  // forum tables in the shared D1 database. Runtime code imports the combined
  // schema from @repo/db for relations and query typing.
  schema: "../../packages/db/src/forum-only.schema.ts",
  out: "./migrations",
  dialect: "sqlite",
  dbCredentials: {
    databaseId: "5b8db4e9-db3e-4437-948b-0bcdf166d6a2",
  },
});
