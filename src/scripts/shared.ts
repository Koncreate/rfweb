export const sharedScript = `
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

  // Google OAuth — POST to sign-in/social, then redirect to the returned URL.
  // Store the current page so the account page can redirect back after the
  // OAuth callback (the callback URL is fixed, so we can't forward query params).
  const googleBtn = document.getElementById('google-signin');
  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      sessionStorage.setItem('auth_return', window.location.pathname + window.location.search);
      try {
        const resp = await fetch('/api/auth/sign-in/social', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: 'google' })
        });
        const data = await resp.json();
        if (data.url) { window.location.href = data.url; return; }
      } catch { /* fall through */ }
      // Fallback: try direct redirect (some Better Auth configs support GET)
      window.location.href = '/api/auth/sign-in/google';
    });
  }

  // Sign out
  const signOutBtn = document.getElementById('sign-out-btn');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', () => {
      window.location.href = '/api/auth/sign-out';
    });
  }

  // -------------------------------------------------------------------
  // Unified auth client + Lemon Squeezy event hooks + window globals
  // -------------------------------------------------------------------
  // Loaded on every page (via pageShell). Pages may add their own globals
  // on top (e.g. landing.js adds \`donate\` plus a Turnstile-gated
  // \`collectEmail\` form handler that calls into authClient.collectEmail).
  // Bare assignments below go to \`window\` so plan buttons (on / or
  // /pricing) resolve correctly: data-on:click="checkout('conscript')".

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
    }
  };

  // Lemon.js success handler — single registration shared by /pricing and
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

  // ---------------------------------------------------------------------
  // Scroll-reveal — page-wide IntersectionObserver
  // ---------------------------------------------------------------------
  // Every element with class="reveal" fades-and-slides-up the first time
  // it intersects the viewport. Used by / (comprehensive plan: §2-§6 +
  // footer) and /pricing (current subscription island + plans grid). The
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
`;
