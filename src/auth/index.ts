import type { D1Database, IncomingRequestCfProperties, KVNamespace } from "@cloudflare/workers-types";

import { betterAuth } from "better-auth";
import { withCloudflare } from "better-auth-cloudflare";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "../db/auth.schema";

function createAuth(
  env?: {
    DB: D1Database;
    KV: KVNamespace;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    POSTHOG_PROJECT_API_KEY?: string;
  },
  cf?: IncomingRequestCfProperties,
  baseURL?: string
) {
  const db = env
    ? drizzle(env.DB, { schema, logger: true })
    : ({} as any);

  return betterAuth({
    baseURL,
    ...withCloudflare(
      {
        cf: cf || {},
        d1: {
          db,
          options: {
            usePlural: true,
          },
        },
        kv: env?.KV,
      },
      {
        database: drizzleAdapter(db, {
          provider: "sqlite",
          usePlural: true,
        }),
        emailAndPassword: {
          enabled: true,
        },
        socialProviders: env?.GOOGLE_CLIENT_ID
          ? {
              google: {
                enabled: true,
                clientId: env.GOOGLE_CLIENT_ID,
                clientSecret: env.GOOGLE_CLIENT_SECRET,
              },
            }
          : undefined,
        rateLimit: {
          enabled: true,
          window: 60,
          max: 100,
        },
        user: {
          // All subscription state lives on the Better Auth user record and
          // is written by the Lemon Squeezy webhook handler in
          // functions/[[path]].ts (handleLemonWebhook). The initial-state SSE
          // reads these fields directly — no per-request LS API call.
          additionalFields: {
            tier: { type: "string", required: false, defaultValue: "free" },
            subscriptionStatus: { type: "string", required: false, defaultValue: "none" },
            lsCustomerId: { type: "string", required: false },
            lsSubscriptionId: { type: "string", required: false },
            planName: { type: "string", required: false },
          },
        },
      }
    ),
  });
}

// For CLI schema generation
export const auth = createAuth();
export { createAuth };
