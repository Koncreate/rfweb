import { pageShell } from "./shared";

// Swiper CDN — image slider for the hero section
const SWIPER_CSS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css";
const SWIPER_JS = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js";

// Turnstile — Cloudflare's free CAPTCHA alternative
const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";
const TURNSTILE_SITEKEY = "0x4AAAAAAD1NQvgGQyMiT--c";

const landingBody = `
<!-- Swiper CSS loaded in <head> via pageShell override -->

<section class="hero">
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
    <a href="/pricing" class="button-link">support the game</a>
    <a href="#lead" class="ink-faint">or join the waitlist</a>
  </div>
</section>

<section>
  <h2>What you get</h2>
  <dl class="benefits">
    <div>
      <dt>Access to testing servers</dt>
      <dd>Get access to development servers ahead of public release</dd>
    </div>
    <div>
      <dt>private discord communities</dt>
      <dd>To follow the development more intimately</dd>
    </div>
    <div>
      <dt>Eternal gratitute</dt>
      <dd>For funding my dream</dd>
    </div>
  </dl>
</section>

<section id="lead" aria-labelledby="lead-heading">
  <h2 id="lead-heading">Stay informed</h2>
  <p class="label-kicker">JOIN THE WAITLIST</p>
  <div id="lead-collector">
    <form data-on:submit="collectEmail" class="lead-form">
      <div class="cf-turnstile" data-sitekey="${TURNSTILE_SITEKEY}" data-action="turnstile-spin-v1"></div>
      <input type="email" name="email" placeholder="you@example.com" data-bind="email" required
             data-attr:disabled="!$email || !$email.includes('@')">
      <button type="submit"
              data-attr:disabled="!$email || !$email.includes('@')">Get early access</button>
    </form>
  </div>
</section>

<section id="donate" aria-labelledby="donate-heading">
  <hr>
  <h2 id="donate-heading">Support the project</h2>
  <p>One-time donation, any amount. No subscription, no commitment.</p>
  <div id="donate-collector" class="stack">
    <div class="row" style="gap:var(--vs-s, 0.5rem)">
      <input type="number" id="donate-amount" name="amount" min="5" value="10"
             data-bind="donateAmount"
             placeholder="10" aria-label="Donation amount in dollars"
             style="max-inline-size:8rem">
      <span class="ink-faint">USD</span>
    </div>
    <div class="row">
      <button data-on:click="donate($donateAmount)">Donate</button>
      <a href="/pricing" class="ink-faint">or subscribe instead</a>
    </div>
  </div>
</section>
`;

export const landingPage = pageShell({
  title: "Rhodesian Front: Action MMORPG",
  current: "/",
  body: landingBody,
  scripts: '<script src="' + TURNSTILE_SCRIPT + '" async defer></script><script src="' + SWIPER_JS + '" defer></script><script src="/landing.js"></script>',
  head: `<link rel="stylesheet" href="${SWIPER_CSS}">`,
});
