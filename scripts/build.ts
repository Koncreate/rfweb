import { writeFileSync, mkdirSync, readFileSync, existsSync, copyFileSync } from "fs";
import { NOT_FOUND_HTML } from "./errorPages";
import {
  GRAFFITI_CDN,
  DATASTAR_CDN,
  TURNSTILE_SCRIPT,
  TURNSTILE_SITEKEY,
  readTemplate,
  renderFooter,
  cleanGeneratedFiles,
  renderPage,
} from "@repo/build";

// ── App-specific CDN constants ─────────────────────────────────────────────

const SAPLING_CDN = "https://cdn.jsdelivr.net/npm/sapling-island@0.2.2";
const LEMON_JS_CDN = "https://app.lemonsqueezy.com/js/lemon.js";
const SWIPER_CSS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css";
const SWIPER_JS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js";

// ── Clean generated files ──────────────────────────────────────────────────

cleanGeneratedFiles([
  "public/index.html",
  "public/account.html",
  "public/404.html",
  "public/brand.css",
  "public/landing.js",
  "public/account.js",
  "public/shared.js",
]);

mkdirSync("public", { recursive: true });

// ── Load templates ─────────────────────────────────────────────────────────

const layout = readTemplate("src/html/layout.html");
const headerTemplate = readTemplate("src/html/partials/header.html");
const footerTmpl = readTemplate("src/html/partials/footer.html");
const plansTemplate = readTemplate("src/html/partials/plans.html");

// ── Render helpers ─────────────────────────────────────────────────────────

function renderHeader(current: "/" | "/account"): string {
  return headerTemplate.replace(
    "{{CURRENT_HOME}}",
    current === "/" ? 'aria-current="page"' : "",
  );
}

const footerHtml = renderFooter(footerTmpl);

// CDN replacements used in the layout template.
const CDN_REPLACEMENTS: Record<string, string> = {
  GRAFFITI_CDN,
  DATASAR_CDN: DATASTAR_CDN,
  SAPLING_CDN,
  LEMON_JS_CDN,
};

// ── Pages ──────────────────────────────────────────────────────────────────

const pages: Array<{
  src: string;
  dest: string;
  title: string;
  current: "/" | "/account";
  head?: string;
  scripts?: string;
}> = [
  {
    src: "index.html",
    dest: "public/index.html",
    title: "Rhodesian Front: Action MMORPG",
    current: "/",
    head: `<link rel="stylesheet" href="${SWIPER_CSS}">`,
    scripts:
      `<script src="${TURNSTILE_SCRIPT}" async defer></script>` +
      `<script src="${SWIPER_JS}" defer></script>` +
      // landing.js must run AFTER swiper-bundle.min.js (defer ensures it
      // joins the defer queue and runs after the Swiper script) and AFTER
      // /shared.js (which sets window.authClient at parse time).
      `<script src="/landing.js" defer></script>`,
  },
  {
    src: "account.html",
    dest: "public/account.html",
    title: "Account: Rhodesian Front",
    current: "/account",
    scripts: '<script src="/account.js"></script>',
  },
];

for (const page of pages) {
  const pagePath = `src/html/pages/${page.src}`;
  if (!existsSync(pagePath)) {
    throw new Error(`Missing page template: ${pagePath}`);
  }

  let body = readFileSync(pagePath, "utf-8");
  body = body
    .replace("{{PLANS}}", plansTemplate)
    .replace("{{FOOTER}}", footerHtml)
    .replace(/\{\{TURNSTILE_SITEKEY\}\}/g, TURNSTILE_SITEKEY);

  const html = renderPage({
    layout,
    headerHtml: renderHeader(page.current),
    title: page.title,
    body,
    head: page.head,
    replacements: {
      ...CDN_REPLACEMENTS,
      SCRIPTS: page.scripts ?? "",
    },
  });
  writeFileSync(page.dest, html);
}

// ── Static assets ──────────────────────────────────────────────────────────

writeFileSync("public/404.html", NOT_FOUND_HTML);

copyFileSync("src/styles/brand.css", "public/brand.css");
copyFileSync("src/scripts/shared.js", "public/shared.js");
copyFileSync("src/scripts/landing.js", "public/landing.js");
copyFileSync("src/scripts/account.js", "public/account.js");

console.log("Build complete — public/ populated");
