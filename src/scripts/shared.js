// ---------------------------------------------------------------------
// Reveal-on-scroll gate
// ---------------------------------------------------------------------
// Set <html class="js-reveal"> so the .reveal transition rule in
// brand.css takes effect. The selector is gated on .js-reveal so the
// page degrades gracefully when JS is disabled or blocked: content stays
// visible without the class. shared.ts runs synchronously inside <body>
// before <main> paints, so this avoids FOUC on slower connections.
document.documentElement.classList.add('js-reveal');

// Header auth + PostHog identify — single fetch, shared result.
(async () => {
  let user = null;
  try {
    const resp = await fetch('/api/auth/identify');
    if (resp.status === 200) {
      const data = await resp.json();
      if (data && data.id) user = data;
    }
  } catch { /* offline */ }

  // PostHog identify (was inline in pageShell — now lives here)
  if (user && typeof posthog !== 'undefined') {
    posthog.identify(user.id, { email: user.email, name: user.name, tier: user.tier });
  }

  // Header UI: show sign-in button or profile picture
  const btn = document.getElementById('auth-btn');
  const pfp = document.getElementById('auth-pfp');
  const dropdown = document.getElementById('pfp-dropdown');
  if (!btn || !pfp) return;

  if (user) {
    btn.style.display = 'none';
    pfp.style.display = 'inline-flex';
    if (user.image) {
      const img = document.createElement('img');
      img.src = user.image;
      img.alt = '';
      img.width = 32;
      img.height = 32;
      img.style.borderRadius = '50%';
      img.style.position = 'relative';
      img.style.zIndex = '1';
      pfp.prepend(img);
    } else {
      const span = document.createElement('span');
      span.className = 'pfp-fallback';
      span.textContent = user.name?.[0] || '?';
      span.style.position = 'relative';
      span.style.zIndex = '1';
      pfp.prepend(span);
    }

    // Dropdown toggle
    pfp.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.hidden = !dropdown.hidden;
    });
    document.addEventListener('click', () => { dropdown.hidden = true; });
  } else {
    btn.style.display = '';
    pfp.style.display = 'none';
    if (dropdown) dropdown.hidden = true;
  }
})();

// Dialog open/close
const authDialog = document.getElementById('auth-dialog');
const authBtn = document.getElementById('auth-btn');
if (authDialog && authBtn) {
  authBtn.addEventListener('click', () => authDialog.showModal());
  authDialog.addEventListener('click', (e) => {
    if (e.target === authDialog) authDialog.close();
  });
}

// -------------------------------------------------------------------
// Unified auth client + Lemon Squeezy event hooks + window globals
// -------------------------------------------------------------------
// Loaded on every page (via pageShell). Pages may add their own globals
// on top (e.g. landing.js adds \`donate\` plus a Turnstile-gated
// \`collectEmail\` form handler that calls into authClient.collectEmail).
// Bare assignments below go to \`window\` so plan buttons (on / only)
// ) resolve correctly: data-on:click="checkout('conscript')".

authClient = {
  baseURL: window.location.origin,
  async collectEmail(email) {
    const resp = await fetch(this.baseURL + '/api/collect-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return resp.text();
  },
  async checkout(slug, amount) {
    const body = { slug };
    if (amount) body.amount = amount;
    const resp = await fetch(this.baseURL + '/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body)
    });
    return resp.json();
  },
  async openPortal() {
    const resp = await fetch(this.baseURL + '/api/portal', {
      method: 'GET',
      credentials: 'include'
    });
    return resp.json();
  },
  async signInEmail(email, password) {
    const resp = await fetch(this.baseURL + '/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return resp.json();
  },
  async signInSocial(provider) {
    const resp = await fetch(this.baseURL + '/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider })
    });
    const data = await resp.json();
    if (data.url) window.location.href = data.url;
    return data;
  },
  async signUp(email, password, name) {
    const resp = await fetch(this.baseURL + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name })
    });
    return resp.json();
  },
  async signOut() {
    const resp = await fetch(this.baseURL + '/api/auth/sign-out', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    return resp.json();
  }
};

// Lemon.js success handler — registered once on /.
// /. The LS webhook is the source of truth for state updates; this is
// purely UX (jump the user to /account immediately after a successful
// checkout rather than leaving them on the overlay while the webhook
// round-trip completes).
if (typeof LemonSqueezy !== 'undefined') {
  let lastSuccessStamp = 0;
  window.addEventListener('lemonSqueezy:checkout:success', (e) => {
    const now = Date.now();
    if (now - lastSuccessStamp < 1000) return;
    lastSuccessStamp = now;
    if (typeof posthog !== 'undefined') {
      posthog.capture('lemon_checkout_success', (e && e.detail) || {});
    }
    window.location.href = '/account?checkout=success';
  });
}

// Window globals for plan-card buttons (data-on:click="checkout('xxx')")
// and the "Manage subscription" button (data-on:click="openPortal").
checkout = async (plan) => {
  if (typeof posthog !== 'undefined') posthog.capture('checkout_clicked', { plan });
  const data = await authClient.checkout(plan);
  if (data && data.url) {
    if (typeof LemonSqueezy !== 'undefined' && LemonSqueezy.Url) {
      LemonSqueezy.Url.Open(data.url);
    } else {
      window.location.href = data.url;
    }
  } else {
    window.location.href = '/account?return=' + encodeURIComponent(window.location.pathname);
  }
};

openPortal = async () => {
  if (typeof posthog !== 'undefined') posthog.capture('portal_opened');
  const data = await authClient.openPortal();
  if (data && data.url) {
    if (typeof LemonSqueezy !== 'undefined' && LemonSqueezy.Url) {
      LemonSqueezy.Url.Open(data.url);
    } else {
      window.location.href = data.url;
    }
  }
};

// Auth globals used by /account (data-on:submit="signInWithEmail", etc.)
signInWithEmail = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  const email = e.target.querySelector('input[name="email"]').value;
  const password = e.target.querySelector('input[name="password"]').value;
  const result = await authClient.signInEmail(email, password);
  if (result.error) {
    if (btn) btn.disabled = false;
    const el = document.getElementById('auth-error-email');
    if (el) { el.textContent = result.error.message || 'Sign in failed'; el.hidden = false; }
  } else {
    if (typeof posthog !== 'undefined') posthog.capture('user_signed_in', { method: 'email' });
    const redirect = sessionStorage.getItem('auth_return') || '/account';
    sessionStorage.removeItem('auth_return');
    window.location.href = redirect;
  }
};

signInWithGoogle = async () => {
  if (typeof posthog !== 'undefined') posthog.capture('google_sign_in_clicked');
  // Preserve the current page so we can return here after the OAuth
  // callback (Better Auth's callback URL is fixed, so query params
  // like ?return=... don't survive the round-trip). Don't overwrite
  // an explicit ?return= value already stored by /account.
  if (!sessionStorage.getItem('auth_return')) {
    sessionStorage.setItem('auth_return', window.location.pathname + window.location.search);
  }
  try {
    const data = await authClient.signInSocial('google');
    // signInSocial already redirects when data.url is present; if it
    // ever returns without a URL, fall back to the direct endpoint.
    if (!data || !data.url) {
      window.location.href = '/api/auth/sign-in/google';
    }
  } catch {
    window.location.href = '/api/auth/sign-in/google';
  }
};

signUp = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  const name = e.target.querySelector('input[name="name"]').value;
  const email = e.target.querySelector('input[name="email"]').value;
  const password = e.target.querySelector('input[name="password"]').value;
  const result = await authClient.signUp(email, password, name);
  if (result.error) {
    if (btn) btn.disabled = false;
    const el = document.getElementById('auth-error-signup');
    if (el) { el.textContent = result.error.message || 'Sign up failed'; el.hidden = false; }
  } else {
    if (typeof posthog !== 'undefined') posthog.capture('user_signed_up');
    const redirect = sessionStorage.getItem('auth_return') || '/account';
    sessionStorage.removeItem('auth_return');
    window.location.href = redirect;
  }
};

signOut = async () => {
  if (typeof posthog !== 'undefined') posthog.capture('user_signed_out');
  await authClient.signOut();
  window.location.reload();
};

// Sign out button in the header dropdown
const signOutBtn = document.getElementById('sign-out-btn');
if (signOutBtn) {
  signOutBtn.addEventListener('click', signOut);
}

// ---------------------------------------------------------------------
// Scroll-reveal — page-wide IntersectionObserver
// ---------------------------------------------------------------------
// Every element with class="reveal" fades-and-slides-up the first time
// it intersects the viewport. Used by / (the only consumer now). The
// .reveal selector hides content initially via .js-reveal .reveal in
// brand.css; we add .is-revealed when IO fires isIntersecting. One-shot
// (.unobserve after first hit) so scroll-back never re-animates.
// rootMargin shrinks the bottom of the viewport by 10% so reveal feels
// intentional rather than twitchy at the edge.
if (typeof IntersectionObserver !== 'undefined') {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
} else {
  // Old browser without IntersectionObserver — show all reveals
  // immediately so users still see content.
  document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-revealed'));
}
