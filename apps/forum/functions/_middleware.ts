/// <reference path="../worker-configuration.d.ts" />

const READ_LIMIT = 100;
const WRITE_LIMIT = 10;
const WINDOW_SECONDS = 60;

function isStaticAsset(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return false;
  return pathname === "/" || /\.(html|css|js|png|jpg|jpeg|gif|svg|webp|ico|woff2?|ttf|otf)$/.test(pathname);
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);

  const rateLimitResult = isStaticAsset(url.pathname) || url.pathname.startsWith("/api/auth/") || url.pathname.startsWith("/api/sse/")
    ? { allowed: true }
    : await checkRateLimit(request, env);
  if (!rateLimitResult.allowed) {
    return new Response("Too Many Requests", {
      status: 429,
      headers: {
        "Content-Type": "text/plain",
        "Retry-After": String(rateLimitResult.retryAfter ?? WINDOW_SECONDS),
      },
    });
  }

  if (isMutatingMethod(request.method)) {
    const csrfResult = checkCsrf(request, url.origin);
    if (!csrfResult.valid) {
      return new Response(csrfResult.reason, {
        status: 403,
        headers: { "Content-Type": "text/plain" },
      });
    }
  }

  const response = await context.next();

  const contentType = response.headers.get("Content-Type") ?? "";
  if (contentType.includes("text/html") || url.pathname.startsWith("/api/fragments")) {
    response.headers.set("Content-Security-Policy", FORUM_CSP);
  }

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()");
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");

  return response;
};

const FORUM_CSP = [
  "default-src 'self'",
  // Scripts: app CDN (Datastar, Graffiti), Turnstile CAPTCHA
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://challenges.cloudflare.com",
  // Styles: app CDN for Graffiti
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  // Images + fonts: self + data URIs + any https
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  // Connections: app CDN (Datastar — uses EventSource/SSE on same origin)
  "connect-src 'self' https://cdn.jsdelivr.net",
  // Frames: Turnstile challenge iframe
  "frame-src https://challenges.cloudflare.com",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Reporting: CSP violations sent to PostHog via same-origin handler
  "report-uri /api/csp-report",
  "base-uri 'self'",
].join("; ")

function isMutatingMethod(method: string): boolean {
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}

function checkCsrf(
  request: Request,
  expectedOrigin: string,
): { valid: boolean; reason?: string } {
  const origin = request.headers.get("Origin");
  const referer = request.headers.get("Referer");

  if (origin === expectedOrigin) {
    return { valid: true };
  }

  if (typeof referer === "string" && referer.startsWith(expectedOrigin + "/")) {
    return { valid: true };
  }

  return { valid: false, reason: "CSRF violation: invalid origin" };
}

async function checkRateLimit(
  request: Request,
  env: Env,
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const clientIP = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const isWrite = isMutatingMethod(request.method);
  const limit = isWrite ? WRITE_LIMIT : READ_LIMIT;

  const now = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(now / WINDOW_SECONDS) * WINDOW_SECONDS;
  const key = `rate_limit:${clientIP}:${isWrite ? "write" : "read"}:${windowStart}`;

  try {
    const current = await env.KV.get(key);
    const count = current ? parseInt(current, 10) : 0;

    if (count >= limit) {
      const retryAfter = WINDOW_SECONDS - (now - windowStart);
      return { allowed: false, retryAfter };
    }

    await env.KV.put(key, String(count + 1), {
      expirationTtl: WINDOW_SECONDS * 2,
    });
  } catch {

  }

  return { allowed: true };
}
