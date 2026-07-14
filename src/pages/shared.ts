// ---------------------------------------------------------------------------
// Vendoring
// ---------------------------------------------------------------------------

// Pinned to a specific version of the @drop-in/graffiti minimal bundle.
// Minimal ships core (variables, reset, element styling) + utilities (~26KB
// compressed). No layout patterns; we declare .stack / .row / .grid-2 / .plans-
// grid primitives ourselves in the override layer.
export const GRAFFITI_CDN =
  "https://cdn.jsdelivr.net/npm/@drop-in/graffiti@4.30.0/dist/minimal.css";

export const DATASAR_CDN =
  "https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js";
export const SAPLING_CDN =
  "https://cdn.jsdelivr.net/npm/sapling-island@0.2.2";
export const LEMON_JS_CDN =
  "https://app.lemonsqueezy.com/js/lemon.js";

// ---------------------------------------------------------------------------
// Page assembly helpers
// ---------------------------------------------------------------------------

export type Route = "/" | "/pricing" | "/account" | "/content";

export function header(current: Route): string {
  const navLink = (href: Route, label: string) =>
    `<a href="${href}"${href === current ? ' aria-current="page"' : ""}>${label}</a>`;
  return `
<header class="page-header">
  <a href="/" class="brand"${current === "/" ? ' aria-current="page"' : ""}>Rhodesian Front</a>
  <nav aria-label="Primary">
    ${navLink("/pricing", "Pricing")}
    <a href="https://rkv.justblogged.com/" target="_blank" rel="noopener">Blog</a>
    <span id="auth-pfp" style="display:none;position:relative;inline-size:32px;block-size:32px;cursor:pointer">
      <div id="pfp-dropdown" class="pfp-dropdown" hidden>
        <a href="/account">Account</a>
        <hr>
        <button type="button" id="sign-out-btn" class="pfp-signout">Sign out</button>
      </div>
    </span>
    <button id="auth-btn" type="button" class="auth-btn">Sign in</button>
  </nav>
</header>

<dialog id="auth-dialog">
  <div class="dialog-panel">
    <button type="button" class="dialog-close" aria-label="Close" onclick="this.closest('dialog').close()">&times;</button>
    <h2>Sign in</h2>
    <div class="stack-l">
      <button type="button" id="google-signin" class="google-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
        <span>Continue with Google</span>
      </button>
      <a href="/account" class="google-btn" style="text-decoration:none;justify-content:center">Sign in with email</a>
      <p class="ink-faint">A Rhodesian Front account will be created if you don't have one yet.</p>
    </div>
  </div>
</dialog>

<a href="#main" class="skip">Skip to content</a>
`;
}

export function pageShell(opts: {
  title: string;
  current: Route;
  body: string;
  scripts: string;
  head?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${opts.title}</title>
  <link rel="stylesheet" href="${GRAFFITI_CDN}">
  <link rel="stylesheet" href="/brand.css">
  ${opts.head ?? ""}
</head>
<body>
${header(opts.current)}
<main id="main" class="center-page">
${opts.body}
</main>
<script src="/posthog.js"></script>
<script src="/shared.js"></script>
<script type="module" src="${SAPLING_CDN}"></script>
<script type="module" src="${DATASAR_CDN}"></script>
<script src="${LEMON_JS_CDN}" defer></script>
${opts.scripts}
</body>
</html>`;
}
