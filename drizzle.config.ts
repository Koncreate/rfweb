import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/auth.schema.ts",
  out: "./migrations",
  dialect: "sqlite",
  driver: "d1-http",
  dbCredentials: {
    databaseId: process.env.D1_DATABASE_ID || "ca9c64e1-7589-4f65-97ad-cc8b969530e9",
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "acbfc458a9fb353cc0a349ca9ad75994",
    token: process.env.CLOUDFLARE_API_TOKEN || "",
  },
});