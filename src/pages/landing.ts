import { pageShell } from "./shared";
import { plansHTML } from "../components/plans";

// Swiper CDN — image slider for the hero section
const SWIPER_CSS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css";
const SWIPER_JS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js";

// Turnstile — Cloudflare's free CAPTCHA alternative (used inside the waitlist modal)
const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";
const TURNSTILE_SITEKEY = "0x4AAAAAAD1NQvgGQyMiT--c";

// ---------------------------------------------------------------------------
// Marketing copy
//
// Section structure (matches the comprehensive plan):
//   §0  page-header     — sticky identity + nav (rendered by pageShell)
//   §1  hero            — fullscreen Swiper + CTAs that re-open modals
//   §2  Why             — semantic <dl> of three game-pitch promises
//   §3  What you get    — 6-card grid of subscriber perks
//   §4  Plans           — plansHTML (Monthly/Annual toggle + cards)
//   §5  Field ops       — waitlist + donate panels (re-open the same modals)
//   §6  Footer          — copyright + secondary nav
//
// All five below-hero sections use the same h2 + label-kicker pattern.
// Field ops buttons call showModal() inline on the existing dialogs (no
// duplicated modal markup).
// ---------------------------------------------------------------------------

const landingBody = `
<link rel="stylesheet" href="${SWIPER_CSS}">

<!-- §1 Hero — fullscreen Swiper + CTAs that open the §5 modals inline. -->
<section class="hero hero--fullscreen">
  <div class="swiper hero-swiper">
    <div class="swiper-wrapper">
      <div class="swiper-slide hero-slide" style="background:linear-gradient(135deg,rgba(0,0,0,0.5),rgba(0,0,0,0.7)),url('/attackjet.webp') center/cover no-repeat">
        <h1 data-swiper-parallax="-100">Rhodesian Front</h1>
        <p data-swiper-parallax="-200">Persistence Action MMO</p>
      </div>
      <div class="swiper-slide hero-slide" style="background:linear-gradient(135deg,rgba(0,0,0,0.5),rgba(0,0,0,0.7)),url('/Rhodesian_Eland901.webp') center/cover no-repeat">
        <h1 data-swiper-parallax="-100">Access to testing servers</h1>
        <p data-swiper-parallax="-200">Get access to development servers ahead of public release, shape the game as it's being built</p>
      </div>
      <div class="swiper-slide hero-slide" style="background:linear-gradient(135deg,rgba(0,0,0,0.5),rgba(0,0,0,0.7)),url('/map.webp') center/cover no-repeat">
        <h1 data-swiper-parallax="-100">Asymmetrical factions</h1>
        <p data-swiper-parallax="-200">Never same weapons different skins</p>
      </div>
    </div>
    <div class="swiper-pagination"></div>
  </div>

  <div class="cta">
    <a href="/pricing" class="button-link">View plans</a>
    <div class="cta-secondary">
      <button type="button" id="open-waitlist-btn" class="cta-link">Join waitlist</button>
      <button type="button" id="open-donate-btn" class="cta-link">Make a donation</button>
    </div>
  </div>
</section>

<!-- §2 Why — three game-pitch promises, semantic <dl> (not icon grid). -->
<section class="reveal" aria-labelledby="why-h">
  <p class="label-kicker">WHY</p>
  <h2 id="why-h">Three things make this different.</h2>
  <dl class="benefits">
    <div>
      <span class="benefit-tag">BETA</span>
      <dt>Open beta by Feb 28</dt>
      <dd>One shared map. No resets since 2024. Alpha war-gamed publicly; open beta ships when the dev room locks balance.</dd>
    </div>
    <div>
      <span class="benefit-tag">SCALE</span>
      <dt>Sixty-four soldiers, persistent territory</dt>
      <dd>Two asymmetric factions fight over the same hilly terrain. Holdings carry across seasons — what you take in March you defend in November.</dd>
    </div>
    <div>
      <span class="benefit-tag">ASYMMETRY</span>
      <dt>Faction asymmetry, not balance parity</dt>
      <dd>Different weapons, vehicles, and rules per side — not a reskin. Each match asks a different tactical question instead of which side mirror-wins.</dd>
    </div>
  </dl>
</section>

<!-- §3 What you get — 6 perks, symmetric 3×2 grid (auto-fit → 2 → 1). -->
<section class="reveal" aria-labelledby="perks-h">
  <p class="label-kicker">WHAT YOU GET</p>
  <h2 id="perks-h">Six perks, only as a member.</h2>
  <div class="perk-cards">
    <article class="perk-card">
      <span class="perk-tag">WEEKEND</span>
      <h3>Weekend ops</h3>
      <p>Saturday and Sunday with the dev room. Patch ships, balance passes, your squad reports land in hot.</p>
    </article>
    <article class="perk-card">
      <span class="perk-tag">BI-WEEKLY</span>
      <h3>Dev diary</h3>
      <p>What shipped, what crashed, what's next. Two paragraphs of plain prose. No marketing, no upsell.</p>
    </article>
    <article class="perk-card">
      <span class="perk-tag">PERMANENT</span>
      <h3>Name in credits</h3>
      <p>Your name rolls in the main-menu credits. Carries across patches, seasons, into the open beta.</p>
    </article>
    <article class="perk-card">
      <span class="perk-tag">PRIVATE</span>
      <h3>Strategy Discord</h3>
      <p>Private Discord channels per faction: coordinate cross-faction ops, get patch intel before public release.</p>
    </article>
    <article class="perk-card">
      <span class="perk-tag">MONTHLY</span>
      <h3>Map vote</h3>
      <p>Next release-map region is on the ballot. Tally ships with the patch. You picked it.</p>
    </article>
    <article class="perk-card">
      <span class="perk-tag">ONCE</span>
      <h3>Starter loadout</h3>
      <p>At sign-up: faction-flagged rifle, sidearm, plate. Painted in your role's livery. Yours across accounts.</p>
    </article>
  </div>
</section>

<!-- §4 Plans — single source of truth lives in src/components/plans.ts. -->
<section class="reveal" aria-labelledby="plans-h">
  <p class="label-kicker">PLANS</p>
  <h2 id="plans-h">Three tiers. Cancel anytime.</h2>
  ${plansHTML}
</section>

<!-- §5 Field ops — waitlist + donate panels. Buttons re-open the same
     modals used by the hero CTAs (single source of dialog markup). -->
<section class="reveal field-ops" aria-labelledby="field-h">
  <p class="label-kicker">FIELD OPS</p>
  <h2 id="field-h">Two ways in, if subscribing isn't right.</h2>
  <div class="field-ops-grid">
    <article class="field-ops-panel">
      <span class="benefit-tag">BI-MONTHLY</span>
      <h3>Get early access</h3>
      <p>Bi-monthly updates. One short note, then silence.</p>
      <button type="button" class="cta-link" onclick="document.getElementById('waitlist-dialog').showModal()">Join the waitlist →</button>
    </article>
    <article class="field-ops-panel">
      <span class="benefit-tag">ONE-TIME</span>
      <h3>Support development</h3>
      <p>Any amount, taken once. Funds servers, art, tooling.</p>
      <div class="chips-mini" aria-hidden="true">
        <span class="donate-chip is-selected">$5</span>
        <span class="donate-chip">$10</span>
        <span class="donate-chip">$25</span>
        <span class="donate-chip">$50</span>
      </div>
      <button type="button" class="cta-link" onclick="document.getElementById('donate-dialog').showModal()">Donate →</button>
    </article>
  </div>
</section>

<!-- §6 Footer -->
<footer class="reveal site-footer">
  <p class="ink-faint">© 2026 Rhodesian Front. A persistent action MMO.</p>
  <nav aria-label="Footer">
    <a href="/pricing">Pricing</a>
    <a href="https://rkv.justblogged.com/" target="_blank" rel="noopener">Blog</a>
    <a href="/account">Account</a>
  </nav>
</footer>

<!-- Waitlist modal — email collection. Submits to /api/collect-email. -->
<dialog id="waitlist-dialog">
  <div class="dialog-panel">
    <button type="button" class="dialog-close" aria-label="Close" onclick="this.closest('dialog').close()">&times;</button>
    <h2>Join the waitlist</h2>
    <p class="ink-faint">Early-access news, twice a month. No spam, unsubscribe anytime.</p>
    <form id="waitlist-form" class="stack">
      <label>Email
        <input type="email" name="email" placeholder="you@example.com" required autocomplete="email">
      </label>
      <div class="cf-turnstile" data-sitekey="${TURNSTILE_SITEKEY}" data-action="turnstile-spin-v1"></div>
      <button type="submit">Get early access</button>
      <p id="waitlist-status" class="status status--error" role="alert" hidden></p>
      <p class="status status--active" id="waitlist-success" hidden>You're in. Check your inbox for confirmation.</p>
    </form>
  </div>
</dialog>

<!-- Donate modal — preset chips + custom amount. Submits to /api/checkout?slug=donate. -->
<dialog id="donate-dialog">
  <div class="dialog-panel">
    <button type="button" class="dialog-close" aria-label="Close" onclick="this.closest('dialog').close()">&times;</button>
    <h2>Support the project</h2>
    <p class="ink-faint">One-time donation. No subscription, no commitment.</p>
    <form id="donate-form" class="stack">
      <label>Amount (USD)
        <input type="number" id="donate-amount" name="amount" min="3" max="500" value="10" required>
      </label>
      <div class="donate-chips" role="group" aria-label="Preset donation amounts">
        <button type="button" class="donate-chip is-selected" data-donate-amount="5">$5</button>
        <button type="button" class="donate-chip" data-donate-amount="10">$10</button>
        <button type="button" class="donate-chip" data-donate-amount="25">$25</button>
        <button type="button" class="donate-chip" data-donate-amount="50">$50</button>
      </div>
      <button type="submit" id="donate-submit">Donate via Lemon Squeezy</button>
      <p id="donate-status" class="status status--error" role="alert" hidden></p>
    </form>
    <p class="ink-faint" style="margin-block-start: var(--vs-m); font-size: 0.8125rem;">Tested through Lemon Squeezy test mode — no real cards charged.</p>
  </div>
</dialog>
`;

export const landingPage = pageShell({
  title: "Rhodesian Front: Action MMORPG",
  current: "/",
  body: landingBody,
  scripts:
    '<script src="' + TURNSTILE_SCRIPT + '" async defer></script>' +
    '<script src="' + SWIPER_JS + '" defer></script>' +
    '<script src="/landing.js"></script>',
});
