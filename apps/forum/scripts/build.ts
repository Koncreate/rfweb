import { writeFileSync, mkdirSync, readFileSync, existsSync, copyFileSync } from "fs";
import { execSync } from "child_process";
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
import { brandCSS } from "@repo/styles";
import { forumScript } from "../src/scripts/forum";

// ── Clean generated files ──────────────────────────────────────────────────

cleanGeneratedFiles([
  "public/index.html",
  "public/forums.html",
  "public/f/index.html",
  "public/t/index.html",
  "public/search.html",
  "public/account.html",
  "public/404.html",
  "public/forum.js",
  "public/editor.js",
  "public/brand.css",
  "public/forum.css",
]);

mkdirSync("public", { recursive: true });
mkdirSync("public/f", { recursive: true });
mkdirSync("public/t", { recursive: true });

// ── Load templates ─────────────────────────────────────────────────────────

const layout = readTemplate("src/html/layout.html");
const headerTemplate = readTemplate("src/html/partials/header.html");
const footerTmpl = readTemplate("src/html/partials/footer.html");

// ── Render helpers ─────────────────────────────────────────────────────────

function renderHeader(
  current: "/" | "/forums" | "/f" | "/t" | "/search" | "/account",
): string {
  const currentAttr = 'aria-current="page"';
  const isCurrent = (href: typeof current) => (href === current ? currentAttr : "");

  return headerTemplate
    .replace("{{CURRENT_ROUTE}}", current)
    .replace("{{CURRENT_HOME}}", isCurrent("/"))
    .replace("{{CURRENT_FORUMS}}", isCurrent("/forums"))
    .replace("{{CURRENT_SEARCH}}", isCurrent("/search"))
    .replace("{{CURRENT_ACCOUNT}}", isCurrent("/account"));
}

const footerHtml = renderFooter(footerTmpl);

// CDN replacements used in the forum layout template.
// {{TURNSTILE_SITEKEY}} is replaced at build time via regex below.
const CDN_REPLACEMENTS: Record<string, string> = {
  GRAFFITI_CDN,
  DATASTAR_CDN,
  TURNSTILE_SCRIPT,
  FOOTER: footerHtml,
  // SCRIPTS is overridden per-page below; default is empty so editor.js
  // (509 KB) is NOT loaded on pages that don't need it.
  SCRIPTS: "",
};

// ── Pages ──────────────────────────────────────────────────────────────────

const EDITOR_SCRIPT = '<script src="/editor.js" defer></script>';

const pages: Array<{
  src: string;
  dest: string;
  title: string;
  current: "/" | "/forums" | "/f" | "/t" | "/search" | "/account";
  scripts?: string;
}> = [
  { src: "index.html", dest: "public/index.html", title: "Forum", current: "/" },
  { src: "forums.html", dest: "public/forums.html", title: "Forums", current: "/forums" },
  // forum.html and thread.html have the Lexical rich-text editor
  { src: "forum.html", dest: "public/f/index.html", title: "Forum", current: "/f", scripts: EDITOR_SCRIPT },
  { src: "thread.html", dest: "public/t/index.html", title: "Thread", current: "/t", scripts: EDITOR_SCRIPT },
  { src: "search.html", dest: "public/search.html", title: "Search", current: "/search" },
  { src: "account.html", dest: "public/account.html", title: "Account", current: "/account" },
  { src: "404.html", dest: "public/404.html", title: "404 — Not Found", current: "/" },
];

for (const page of pages) {
  const pagePath = `src/html/pages/${page.src}`;
  if (!existsSync(pagePath)) {
    throw new Error(`Missing page template: ${pagePath}`);
  }

  const body = readFileSync(pagePath, "utf-8")
    .replace(/\{\{TURNSTILE_SITEKEY\}\}/g, TURNSTILE_SITEKEY);

  const html = renderPage({
    layout,
    headerHtml: renderHeader(page.current),
    title: page.title,
    body,
    replacements: {
      ...CDN_REPLACEMENTS,
      SCRIPTS: page.scripts ?? "",
    },
  });
  writeFileSync(page.dest, html);
}

// ── Client-side JS bundles ─────────────────────────────────────────────────

writeFileSync("public/forum.js", forumScript);

buildBundle("src/scripts/editor.ts", "public/editor.js");
buildBundle("src/scripts/sse-manager.ts", "public/sse-manager.js");

function buildBundle(src: string, dest: string): void {
  try {
    const dir = import.meta.dirname;
    execSync(
      `bun build ${dir}/../${src} --outfile ${dir}/../${dest} --target browser --format esm`,
      { stdio: "pipe" },
    );
  } catch (buildErr) {
    console.warn(
      `Bundle build failed (non-fatal): ${src} → ${dest}`,
      String(buildErr),
    );
  }
}

// ── Static CSS ─────────────────────────────────────────────────────────────

writeFileSync("public/brand.css", brandCSS);
copyFileSync("src/styles/forum.css", "public/forum.css");

console.log("Forum build complete — public/ populated");
