import type { D1Database, IncomingRequestCfProperties, KVNamespace } from "@cloudflare/workers-types";

import { betterAuth, APIError } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { withCloudflare } from "better-auth-cloudflare";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "@repo/db";
import { getTurnstileToken, verifyTurnstile } from "./turnstile";

function createAuth(
  env?: {
    DB: D1Database;
    KV: KVNamespace;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    POSTHOG_PROJECT_API_KEY?: string;

    LOGGER?: boolean;
  },
  cf?: IncomingRequestCfProperties,
  baseURL?: string
) {
  const db = env
    ? drizzle(env.DB, { schema, logger: !!env?.LOGGER })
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
        experimental: {
          joins: true,
        },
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
                prompt: "select_account",
              },
            }
          : undefined,
        rateLimit: {
          enabled: true,
          window: 60,
          max: 100,
        },
        hooks: {
          before: createAuthMiddleware(async (ctx) => {
            const request = ctx.request;
            if (!request || request.method !== "POST") return;

            const path = new URL(request.url).pathname;
            const isAuthPath =
              path === "/sign-in/email" || path === "/sign-up";
            if (!isAuthPath) return;

            const token = getTurnstileToken(request);
            if (!token || !(await verifyTurnstile(token))) {
              throw new APIError("BAD_REQUEST", {
                message: "CAPTCHA verification failed. Please try again.",
              });
            }
          }),
        },
        user: {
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

export type CreateAuthEnv = {
  DB: D1Database;

  KV: any;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  POSTHOG_PROJECT_API_KEY?: string;
};

export function createAuthFromEnv(
  env: CreateAuthEnv,
  cf?: IncomingRequestCfProperties,
  baseURL?: string,
) {
  return createAuth(env, cf, baseURL);
}

export const auth = createAuth();
export { createAuth };
export { getTurnstileToken, verifyTurnstile } from "./turnstile";
