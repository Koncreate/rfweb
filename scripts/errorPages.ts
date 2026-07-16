// ---------------------------------------------------------------------------
// 404 page — served by CF Pages for any unmatched route
// ---------------------------------------------------------------------------
// Without this file, some CF Pages project configurations silently cascade
// unmatched routes to index.html (200). A static 404.html is the cleanest
// override — Pages maps missing routes to it automatically and returns the
// proper 404 status code.
//
// Style matches the home/landing pages but is fully inline (no Graffiti
// dependency) so the 404 page works even if /brand.css or the CDN is unreachable.

export const NOT_FOUND_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 — Page not found · Rhodesian Front</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #1c1a17;
      --ink: #f1eddf;
      --ink-soft: #f1eddfb8;
      --ink-faint: #f1eddf99;
      --rule: #f1eddf1f;
      --color-rust: #c45c25;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    html, body {
      background: var(--bg);
      color: var(--ink);
      font-family: ui-sans-serif, system-ui, sans-serif;
      line-height: 1.55;
      margin: 0;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    main {
      flex: 1;
      width: min(100%, 58rem);
      margin-inline: auto;
      padding: clamp(2rem, 6vw, 4rem) clamp(1rem, 3vw, 2rem);
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 1rem;
    }
    .kicker {
      font-family: var(--font-mono);
      font-size: 0.625rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--ink-soft);
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4.2vw, 3.5rem);
      line-height: 1.05;
      max-inline-size: 22ch;
      text-wrap: balance;
      margin: 0;
    }
    p {
      color: var(--ink-soft);
      max-inline-size: 50ch;
      text-wrap: pretty;
      margin: 0;
    }
    .back {
      margin-block-start: 1rem;
      display: inline-flex;
      align-items: center;
      padding: 0.5rem 1rem;
      background: var(--color-rust);
      color: var(--bg);
      font-weight: 600;
      font-size: 0.9375rem;
      text-decoration: none;
      border-radius: 4px;
      align-self: flex-start;
    }
    .back:hover { background: var(--ink); }
    .url {
      font-family: var(--font-mono);
      font-size: 0.875rem;
      color: var(--ink-faint);
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--rule);
      border-radius: 4px;
      display: inline-block;
    }
  </style>
</head>
<body>
  <main>
    <p class="kicker">HTTP 404 · Page not found</p>
    <h1>There's nothing here.</h1>
    <p>The page you're looking for doesn't exist. The Rhodesian Front doesn't have a separate pricing or content page — plans are inline on the home page, and the operations room is subscriber-only.</p>
    <code class="url" id="broken-path">/</code>
    <a class="back" href="/">← Back to home</a>
  </main>
  <script>
    // Echo the requested path so the user knows what 404'd.
    var el = document.getElementById('broken-path');
    if (el) el.textContent = window.location.pathname + window.location.search;
  </script>
</body>
</html>`;
