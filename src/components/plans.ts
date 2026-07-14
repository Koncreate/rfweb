// -----------------------------------------------------------------------
// Plans section — Monthly/Annual toggle + plan cards
// -----------------------------------------------------------------------
// Used by both src/pages/pricing.ts (with its own h1 "Plans" header and
// the "Current subscription" island above) and src/pages/landing.ts (with
// the hero + benefits + lead collector above). Same markup on both pages
// so visitors get consistent copy.
// Window globals referenced here (`checkout`, `openPortal`) are defined
// in src/scripts/shared.ts and inherited from there.
//
// Important: the `data-signals="{billing: 'monthly'}"` is on the
// OUTER <section> so the toggle buttons (data-on:click="$billing = …")
// and the data-show divs share the same signal scope. Datastar resolves
// signals by walking UP the parent chain — sibling elements can't see
// each other's signals.

export const plansHTML = `
<section data-signals="{billing: 'monthly'}" aria-label="Plan cards">
  <div class="row" style="justify-content:center;margin-block-start:var(--vs-m,1rem);margin-block-end:var(--vs-m,1rem)">
    <div role="tablist" class="tablist billing-toggle" aria-label="Billing period">
      <button role="tab" id="tab-monthly" class="is-active"
              data-billing="monthly"
              data-class:is-active="$billing == 'monthly'"
              data-attr:aria-selected="$billing == 'monthly' ? 'true' : 'false'"
              data-on:click="$billing = 'monthly'">Monthly</button>
      <button role="tab" id="tab-annual"
              data-billing="annual"
              data-class:is-active="$billing == 'annual'"
              data-attr:aria-selected="$billing == 'annual' ? 'true' : 'false'"
              data-on:click="$billing = 'annual'">Annual</button>
    </div>
  </div>

  <div data-show="$billing == 'monthly'">
    <div class="plans-grid">
      <article class="plan">
        <h3>Conscript</h3>
        <data class="price" value="5"><span class="currency">$</span>5<span class="period">/mo</span></data>
        <dl class="features">
          <div><dt>Dev builds</dt><dd>Weekly access, public release minus two weeks.</dd></div>
          <div><dt>Basic weapons pack</dt><dd>Standard inventory set.</dd></div>
          <div><dt>Community Discord</dt><dd>General subscriber channel.</dd></div>
        </dl>
        <button data-on:click="checkout('conscript')">Subscribe</button>
      </article>

      <article class="plan">
        <h3>Knight</h3>
        <data class="price" value="10"><span class="currency">$</span>10<span class="period">/mo</span></data>
        <dl class="features">
          <div><dt>Everything in Conscript</dt><dd>Dev builds, basic weapons, community Discord.</dd></div>
          <div><dt>Premium weapons pack</dt><dd>Expanded inventory, updated quarterly.</dd></div>
          <div><dt>Exclusive skins</dt><dd>Cosmetic content distributed to subscribers.</dd></div>
        </dl>
        <button data-on:click="checkout('knight')">Subscribe</button>
      </article>

      <article class="plan">
        <h3>Command</h3>
        <data class="price" value="30"><span class="currency">$</span>30<span class="period">/mo</span></data>
        <dl class="features">
          <div><dt>Everything in Knight</dt><dd>Premium weapons, skins, dev builds, community Discord.</dd></div>
          <div><dt>Beta features</dt><dd>Experimental mechanics before stable rollouts.</dd></div>
          <div><dt>Direct dev channel</dt><dd>Private Discord for cross-squad coordination with the dev room.</dd></div>
        </dl>
        <button data-on:click="checkout('command')">Subscribe</button>
      </article>
    </div>
  </div>

  <div data-show="$billing == 'annual'" style="display:none">
    <p class="ink-faint" style="margin-block-end:var(--vs-s,0.5rem)">Save with annual billing.</p>
    <div class="plans-grid">
      <article class="plan" data-recommended>
        <span class="ribbon">Best value</span>
        <h3>Knight Annual</h3>
        <data class="price" value="95"><span class="currency">$</span>95<span class="period">/yr</span></data>
        <dl class="features">
          <div><dt>Everything in Knight</dt><dd>All monthly Knight benefits, billed annually.</dd></div>
          <div><dt>Save $25</dt><dd>vs. monthly Knight ($120/yr).</dd></div>
        </dl>
        <button data-on:click="checkout('annual-knight')">Subscribe</button>
      </article>

      <article class="plan">
        <h3>Command Annual</h3>
        <data class="price" value="300"><span class="currency">$</span>300<span class="period">/yr</span></data>
        <dl class="features">
          <div><dt>Everything in Command</dt><dd>All monthly Command benefits, billed annually.</dd></div>
          <div><dt>Save $60</dt><dd>vs. monthly Command ($360/yr).</dd></div>
        </dl>
        <button data-on:click="checkout('annual-command')">Subscribe</button>
      </article>
    </div>
  </div>
</section>
`;
