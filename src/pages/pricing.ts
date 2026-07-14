import { pageShell } from "./shared";
import { plansHTML } from "../components/plans";

const pricingBody = `
<header class="stack">
  <h1>Plans</h1>
  <p class="ink-faint">Monthly or annual. Cancel from the customer portal whenever.</p>
</header>

<!-- Current subscription (signed-in users only). Wrapped in a <section>
     with class="reveal" so it fades in via the page-wide IntersectionObserver
     setup in shared.ts. With signed-out users the inner <section> is
     data-show=false → display:none → wrapper has zero height → IO sees an
     empty box and stays inert. No min-height, no placeholder. -->
<section class="reveal" aria-label="Current subscription" id="current-subscription-section">
  <sapling-island loading="eager">
    <template>
      <div data-signals="{user: null, loading: true, sessionChecked: false}"
           data-init="@get('/api/auth/initial-state')">
        <section data-show="$hasActiveSubscription" class="stack-l">
          <h2>Current subscription</h2>
          <dl class="profile">
            <div>
              <dt>PLAN</dt>
              <dd data-text="$activeSubscriptionPlanName"></dd>
            </div>
            <div>
              <dt>STATUS</dt>
              <dd><span class="status status--active" data-text="$activeSubscriptionStatus"></span></dd>
            </div>
          </dl>
          <div class="row">
            <button data-on:click="openPortal">Manage subscription</button>
            <a href="/account" class="ink-faint">or account &rarr;</a>
          </div>
        </section>
      </div>
    </template>
  </sapling-island>
</section>

<!-- Plan cards. Wraps the embedded plansHTML in a <section class="reveal">
     so the toggle + grid below the current-subscription block fade in
     identically to /. -->
<section class="reveal" aria-label="Available plans">
  ${plansHTML}
</section>
`;

export const pricingPage = pageShell({
  title: "Plans: Rhodesian Front",
  current: "/pricing",
  body: pricingBody,
  scripts: '<script src="/pricing.js?v=2"></script>',
});
