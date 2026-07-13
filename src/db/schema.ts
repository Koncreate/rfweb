import { sqliteTable, text, integer, blob } from "drizzle-orm/sqlite-core";
import { createSelectSchema } from "drizzle-zod";

// User schema extension - additional fields beyond better-auth
export const users = sqliteTable("user", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  stripeCustomerId: text("stripe_customer_id"),
  tier: text("tier").default("free"),
  subscriptionStatus: text("subscription_status").default("none"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export const SelectUserSchema = createSelectSchema(users);

// OAuth account linkage
export const accounts = sqliteTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  provider: text("provider").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  expiresAt: integer("expires_at"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(new Date()),
});

// Files table for R2 integration
export const files = sqliteTable("file", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  key: text("key").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type"),
  size: integer("size"),
  category: text("category"),
  isPublic: integer("is_public", { mode: "boolean" }).default(false),
  description: text("description"),
  uploadedAt: integer("uploaded_at", { mode: "timestamp" }).notNull().default(new Date()),
});

export const SelectFileSchema = createSelectSchema(files);