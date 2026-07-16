/// <reference path="../worker-configuration.d.ts" />

import { createAuthFromEnv } from "@repo/auth";
import { handleCheckout, handlePortal, handleLemonWebhook } from "./handlers/lemon";
import { handleInitialState, handleIdentify } from "./handlers/auth";
import { handleCollectEmail, handleCspReport, servePosthog } from "./handlers/misc";

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);

  if (url.pathname === "/api/auth/initial-state") {
    return handleInitialState(request, env);
  }

  if (url.pathname === "/api/auth/identify") {
    return handleIdentify(request, env);
  }

  if (url.pathname === "/api/checkout" && request.method === "POST") {
    return handleCheckout(request, env, url);
  }

  if (url.pathname === "/api/portal" && request.method === "GET") {
    return handlePortal(request, env);
  }

  if (url.pathname === "/api/lemon/webhook" && request.method === "POST") {
    return handleLemonWebhook(request, env);
  }

  if (url.pathname.startsWith("/api/auth")) {
    const auth = createAuthFromEnv(env, undefined, url.origin);
    return auth.handler(request);
  }

  if (request.method === "POST" && url.pathname === "/api/csp-report") {
    return handleCspReport(request, env);
  }

  if (request.method === "POST" && url.pathname === "/api/collect-email") {
    return handleCollectEmail(request, env);
  }

  if (url.pathname === "/posthog.js") {
    return servePosthog(env);
  }

  return new Response("Not found", { status: 404 });
};
