import { pageShell } from "./shared";

const accountBody = `
<sapling-island loading="eager">
  <template>
    <div data-signals="{user: null, customerState: null, loading: true, sessionChecked: false}"
         data-init="@get('/api/auth/initial-state')">
      <p data-show="$loading && !$sessionChecked" class="label-kicker">CHECKING SESSION&hellip;</p>

      <section data-show="$sessionChecked && !$user" class="stack-xl"
               data-signals="{authTab: 'email'}">
        <header class="stack">
          <h1>Sign in</h1>
          <p class="ink-faint">Access your subscription and billing.</p>
        </header>

        <div role="tablist" class="tablist" aria-label="Sign in method">
          <button role="tab" id="tab-email"
                  class="is-active"
                  data-class:is-active="$authTab == 'email'"
                  data-attr:aria-selected="$authTab == 'email' ? 'true' : 'false'"
                  data-on:click="$authTab = 'email'">Email</button>
          <button role="tab" id="tab-google"
                  data-class:is-active="$authTab == 'google'"
                  data-attr:aria-selected="$authTab == 'google' ? 'true' : 'false'"
                  data-on:click="$authTab = 'google'">Google</button>
          <button role="tab" id="tab-signup"
                  data-class:is-active="$authTab == 'signup'"
                  data-attr:aria-selected="$authTab == 'signup' ? 'true' : 'false'"
                  data-on:click="$authTab = 'signup'">Sign up</button>
        </div>

        <div id="panel-email" role="tabpanel" aria-labelledby="tab-email"
             data-show="$authTab == 'email'">
          <form data-on:submit="signInWithEmail" class="stack">
            <label>Email
              <input type="email" name="email" placeholder="you@example.com" required autocomplete="email">
            </label>
            <label>Password
              <input type="password" name="password" placeholder="Password" required minlength="8" autocomplete="current-password">
            </label>
            <button type="submit">Sign in</button>
            <p id="auth-error-email" class="status status--error" role="alert" hidden></p>
          </form>
        </div>

        <div id="panel-google" role="tabpanel" aria-labelledby="tab-google"
             data-show="$authTab == 'google'" style="display:none">
          <button data-on:click="signInWithGoogle" type="button">Continue with Google</button>
        </div>

        <div id="panel-signup" role="tabpanel" aria-labelledby="tab-signup"
             data-show="$authTab == 'signup'" style="display:none">
          <form data-on:submit="signUp" class="stack">
            <label>Name
              <input type="text" name="name" placeholder="Your name" required minlength="2" autocomplete="name">
            </label>
            <label>Email
              <input type="email" name="email" placeholder="you@example.com" required autocomplete="email">
            </label>
            <label>Password
              <input type="password" name="password" placeholder="Password" required minlength="8" autocomplete="new-password">
            </label>
            <button type="submit">Create account</button>
            <p id="auth-error-signup" class="status status--error" role="alert" hidden></p>
          </form>
        </div>
      </section>

      <section data-show="$user && $sessionChecked" class="stack-xl">
        <header class="stack">
          <h1>Account</h1>
          <p class="ink-faint">Profile and subscription details.</p>
        </header>

        <dl class="profile">
          <div><dt>NAME</dt><dd data-text="$userName || 'Not set'"></dd></div>
          <div><dt>EMAIL</dt><dd data-text="$userEmail"></dd></div>
          <div><dt>TIER</dt><dd data-text="$userTier || 'free'"></dd></div>
          <div><dt>SUBSCRIPTION</dt><dd data-text="$userSubscriptionStatus || 'none'"></dd></div>
        </dl>

        <section data-show="$hasActiveSubscription" class="stack">
          <h2>Subscription</h2>
          <dl class="profile">
            <div><dt>PLAN</dt><dd data-text="$activeSubscriptionPlanName"></dd></div>
            <div><dt>STATUS</dt><dd><span class="status status--active" data-text="$activeSubscriptionStatus"></span></dd></div>
          </dl>
          <div class="row">
            <button data-on:click="openPortal">Manage subscription</button>
          </div>
        </section>

        <section data-show="$user && !$hasActiveSubscription" class="stack">
          <h2>Subscription</h2>
          <p>No active subscription. <a href="/pricing">View plans</a>.</p>
        </section>

        <hr>
        <div class="row">
          <button class="secondary" data-on:click="signOut">Sign out</button>
        </div>
      </section>
    </div>
  </template>
</sapling-island>
`;

export const accountPage = pageShell({
  title: "Account: Rhodesian Front",
  current: "/account",
  body: accountBody,
  scripts: '<script src="/account.js"></script>',
});
