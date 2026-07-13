/// <reference path="../worker-configuration.d.ts" />

import { createAuth } from "../auth";

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  R2_BUCKET: R2Bucket;
  LEADS: KVNamespace;
  POLAR_ACCESS_TOKEN: string;
  POLAR_WEBHOOK_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Auth routes - handle by better-auth (includes Polar webhooks at /polar/webhooks)
    if (url.pathname.startsWith("/api/auth")) {
      const auth = createAuth(
        {
          DB: env.DB,
          KV: env.KV,
          R2_BUCKET: env.R2_BUCKET,
          POLAR_ACCESS_TOKEN: env.POLAR_ACCESS_TOKEN,
          POLAR_WEBHOOK_SECRET: env.POLAR_WEBHOOK_SECRET,
          GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID,
          GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET,
        },
        request.cf,
        getBaseURL(request)
      );
      return auth.handler(request);
    }

    // Collect email endpoint
    if (request.method === "POST" && url.pathname === "/api/collect-email") {
      return handleCollectEmail(request, env);
    }

    return new Response("Not found", { status: 404 });
  },
};

function getBaseURL(request: Request): string {
  return new URL(request.url).origin;
}

async function handleCollectEmail(request: Request, env: Env): Promise<Response> {
  const { email } = (await request.json()) as { email: string };

  if (!email || !email.includes("@")) {
    return new Response(JSON.stringify({ error: "Invalid email" }), { status: 400 });
  }

  // Store in KV leads
  const key = `lead:${Date.now()}:${crypto.randomUUID()}`;
  await env.LEADS.put(key, email);

  // Datastar SSE response
  return new Response(
    `<div id="lead-collector" data-signals="submitted:true">
      <p class="text-success-6 font-medium">Success! Check your email for access instructions.</p>
    </div>`,
    {
      headers: { "Content-Type": "text/plain" },
    }
  );
}