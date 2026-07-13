/// <reference path="../worker-configuration.d.ts" />

import { createAuth } from "../auth";

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  LEADS: KVNamespace;
  POLAR_ACCESS_TOKEN: string;
  POLAR_WEBHOOK_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

// Minimal inline CSS (fallback when CDN unavailable)
const inlineCSS = `
:root { --gap: 1rem; --font-sans: system-ui, sans-serif; }
body { font-family: var(--font-sans); margin: 0; }
.stack-gap { display: flex; flex-direction: column; gap: var(--gap); }
.stack-center { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; }
.w-100% { width: 100%; }
.card { padding: 2rem; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); background: white; }
.button { padding: 0.5rem 1rem; border: none; border-radius: 4px; cursor: pointer; }
.button--primary { background: #007bff; color: white; }
.button--secondary { background: #6c757d; color: white; }
.text-success { color: #28a745; }
.text-error { color: #dc3545; }
.text-center { text-align: center; }
.in-page { min-height: 100vh; }
`;

// Inline HTML pages for Workers
const pages: Record<string, string> = {
  "/": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Join Waitlist</title>
  <style>${inlineCSS}</style>
  <script type="module" src="https://cdn.jsdelivr.net/npm/sapling-island@0.2.2"></script>
  <script type="module" src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js"></script>
</head>
<body class="in-page stack-center">
  <div class="card stack-gap">
    <h1>Join the Waitlist</h1>
    <p>Get early access to our premium platform.</p>
    <sapling-island loading="visible">
      <template>
        <div id="lead-collector" class="stack-gap" data-signals="email:'' submitted:false">
          <div data-show="submitted">
            <p class="text-success">Success! Check your email for access instructions.</p>
          </div>
          <div data-show="!submitted">
            <form data-on-submit="@post('/api/collect-email')" data-target="#lead-collector" data-swap="innerHTML">
              <input type="email" name="email" placeholder="you@example.com" data-bind="email" class="w-100%" required />
              <button type="submit" data-attr-disabled="!$email || !$email.includes('@')" class="button button--primary w-100%">Get Early Access</button>
            </form>
          </div>
        </div>
      </template>
    </sapling-island>
  </div>
</body>
</html>`,
  "/login": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign In</title>
  <style>${inlineCSS}</style>
  <script type="module" src="https://cdn.jsdelivr.net/npm/sapling-island@0.2.2"></script>
  <script type="module" src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js"></script>
</head>
<body class="in-page stack-center">
  <div class="card stack-gap">
    <h1>Welcome Back</h1>
    <sapling-island loading="eager">
      <template>
        <div class="stack-gap" data-signals="{email:'', password:'', loading:false, error:'', provider:'email'}">
          <div style="display: flex; gap: 0.5rem;">
            <button data-on-click="$provider='email'; $error=''" class="button" data-attr-class="$provider === 'email' ? 'button--primary' : 'button--secondary'">Email</button>
            <button data-on-click="$provider='google'; $error=''" class="button" data-attr-class="$provider === 'google' ? 'button--primary' : 'button--secondary'">Google</button>
          </div>
          <div data-show="$provider === 'email'">
            <form data-on-submit="signInWithEmail" class="stack-gap">
              <input type="email" name="email" placeholder="you@example.com" data-bind="email" class="w-100%" required />
              <input type="password" name="password" placeholder="Password" data-bind="password" class="w-100%" required />
              <button type="submit" data-attr-disabled="$loading" class="button button--primary w-100%">Sign In</button>
            </form>
          </div>
          <div data-show="$provider === 'google'">
            <button data-on-click="signInWithGoogle" class="button button--primary w-100%">Sign in with Google</button>
          </div>
          <p data-show="$error" class="text-error">{{$error}}</p>
        </div>
      </template>
    </sapling-island>
  </div>
  <script type="module">
    const authClient = {
      baseURL: window.location.origin,
      async signInEmail(email, password) {
        const resp = await fetch(this.baseURL + '/api/auth/sign-in/email', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
        });
        return resp.json();
      },
      async signInSocial(provider) {
        const resp = await fetch(this.baseURL + '/api/auth/sign-in/social', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider })
        });
        const data = await resp.json();
        if (data.url) window.location.href = data.url;
        return data;
      }
    };
    $signInWithEmail = async (e) => {
      e.preventDefault();
      $loading = true; $error = '';
      const result = await authClient.signInEmail($email, $password);
      if (result.error) { $error = result.error.message || 'Sign in failed'; $loading = false; }
      else { window.location.href = '/premium'; }
    };
    $signInWithGoogle = async () => {
      $loading = true; $error = '';
      await authClient.signInSocial('google');
    };
  </script>
</body>
</html>`,
  "/premium": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Premium Content</title>
  <style>${inlineCSS}</style>
  <script type="module" src="https://cdn.jsdelivr.net/npm/sapling-island@0.2.2"></script>
  <script type="module" src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js"></script>
</head>
<body class="in-page" style="padding: 2rem;">
  <sapling-island loading="eager">
    <template>
      <div data-signals="{user: null, customerState: null, loading:true, sessionChecked:false}">
        <div data-show="$loading && !$sessionChecked"><p>Loading...</p></div>
        <div data-show="$sessionChecked && !$user" class="stack-center min-page">
          <div class="card stack-gap text-center">
            <h1>Premium Access Required</h1>
            <p>Sign in to access premium content.</p>
            <a href="/login"><button class="button button--primary">Sign In</button></a>
          </div>
        </div>
        <div data-show="$customerState && $customerState.activeSubscriptions?.length > 0" style="padding: 2rem;">
          <h1>Premium Content</h1>
          <div class="card stack-gap">
            <h2>Game Launcher Download</h2>
            <p>Download your game launcher below.</p>
            <a href="https://your-cdn.com/game-launcher.exe"><button class="button button--primary">Download Launcher</button></a>
          </div>
          <div style="margin-top: 1rem;">
            <button data-on-click="openPortal" class="button button--primary">Manage Subscription</button>
          </div>
        </div>
        <div data-show="$user && (!$customerState || $customerState.activeSubscriptions?.length === 0) && $sessionChecked" class="stack-center min-page">
          <div class="card stack-gap text-center">
            <h1>Upgrade to Premium</h1>
            <p>Choose your plan to unlock exclusive content.</p>
            <div class="stack-gap">
              <button data-on-click="checkout('conscript')" class="button button--primary w-100%">Conscript - $5/mo</button>
              <button data-on-click="checkout('knights')" class="button button--primary w-100%">Knights - $10/mo</button>
              <button data-on-click="checkout('command')" class="button button--primary w-100%">Command - $20/mo</button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </sapling-island>
  <script type="module">
    const authClient = {
      baseURL: window.location.origin,
      async getSession() {
        const resp = await fetch(this.baseURL + '/api/auth/get-session', { method: 'GET', credentials: 'include' });
        return resp.json();
      },
      async getCustomerState() {
        const resp = await fetch(this.baseURL + '/api/auth/customer/state', { method: 'GET', credentials: 'include' });
        return resp.json();
      },
      async checkout(options) {
        const resp = await fetch(this.baseURL + '/api/auth/checkout', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(options)
        });
        const data = await resp.json();
        if (data.url) window.location.href = data.url;
        return data;
      },
      async openPortal() {
        const resp = await fetch(this.baseURL + '/api/auth/customer/portal', { method: 'GET', credentials: 'include' });
        const data = await resp.json();
        if (data.url) window.location.href = data.url;
        return data;
      }
    };
    (async () => {
      try {
        const session = await authClient.getSession();
        $sessionChecked = true; $loading = false;
        if (session?.user) { $user = session.user; const stateResp = await authClient.getCustomerState(); if (stateResp?.data) $customerState = stateResp.data; }
        else { $user = null; }
      } catch (err) { $sessionChecked = true; $loading = false; $user = null; }
    })();
  </script>
</body>
</html>`,
  "/signup": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign Up</title>
  <style>${inlineCSS}</style>
  <script type="module" src="https://cdn.jsdelivr.net/npm/sapling-island@0.2.2"></script>
  <script type="module" src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js"></script>
</head>
<body class="in-page stack-center">
  <div class="card stack-gap">
    <h1>Create Account</h1>
    <sapling-island loading="eager">
      <template>
        <div class="stack-gap" data-signals="{email:'', password:'', name:'', loading:false, error:''}">
          <form data-on-submit="signUp" class="stack-gap">
            <input type="text" name="name" placeholder="Your name" data-bind="name" class="w-100%" required />
            <input type="email" name="email" placeholder="you@example.com" data-bind="email" class="w-100%" required />
            <input type="password" name="password" placeholder="Password" data-bind="password" class="w-100%" required />
            <button type="submit" data-attr-disabled="$loading" class="button button--primary w-100%">Sign Up</button>
          </form>
          <p data-show="$error" class="text-error">{{$error}}</p>
        </div>
      </template>
    </sapling-island>
  </div>
  <script type="module">
    const authClient = {
      baseURL: window.location.origin,
      async signUpEmail(email, password, name) {
        const resp = await fetch(this.baseURL + '/api/auth/sign-up/email', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, name })
        });
        return resp.json();
      }
    };
    $signUp = async (e) => {
      e.preventDefault();
      $loading = true; $error = '';
      const result = await authClient.signUpEmail($email, $password, $name);
      if (result.error) { $error = result.error.message || 'Sign up failed'; $loading = false; }
      else { window.location.href = '/premium'; }
    };
  </script>
</body>
</html>`
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Serve static pages
    const page = pages[url.pathname];
    if (page) {
      return new Response(page, {
        headers: { "Content-Type": "text/html" },
      });
    }

    // Auth routes - handle by better-auth (includes Polar webhooks at /polar/webhooks)
    if (url.pathname.startsWith("/api/auth")) {
      const auth = createAuth(
        env,
        undefined,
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

  // Datastar response
  return new Response(
    `<div id="lead-collector" data-signals="submitted:true">
      <p class="text-success">Success! Check your email for access instructions.</p>
    </div>`,
    {
      headers: { "Content-Type": "text/plain" },
    }
  );
}