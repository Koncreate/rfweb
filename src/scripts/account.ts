export const accountScript = `
  posthog.capture('page_viewed', { page: 'account' });

  // Persist the return URL from the query string so it survives the
  // Google OAuth redirect round-trip (OAuth doesn't forward query params).
  const returnUrl = new URLSearchParams(window.location.search).get('return');
  if (returnUrl) sessionStorage.setItem('auth_return', returnUrl);

  // If we just came back from a Google OAuth callback, redirect to the
  // stored return URL and clear it so the next direct visit to /account
  // doesn't redirect away.
  const storedReturn = sessionStorage.getItem('auth_return');
  if (storedReturn && window.location.pathname === '/account' && !returnUrl) {
    sessionStorage.removeItem('auth_return');
    window.location.replace(storedReturn);
  }

  const authClient = {
    baseURL: window.location.origin,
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
    },
    async openPortal() {
      const resp = await fetch(this.baseURL + '/api/portal', { method: 'GET', credentials: 'include' });
      const data = await resp.json();
      if (data.url) {
        if (typeof LemonSqueezy !== 'undefined' && LemonSqueezy.Url) {
          LemonSqueezy.Url.Open(data.url);
        } else {
          window.location.href = data.url;
        }
      }
      return data;
    }
  };
  // Tab strip is now driven by Datastar signals (data-on:click, data-show,
  // data-class:is-active, data-attr:aria-selected). No manual DOM needed.
  // Form values come from e.target.querySelector — bare $foo reads in a
  // regular <script> don't reach Datastar's per-element signal store.
  // Initial session/customerState loads via data-init on the data-signals div.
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
      posthog.capture('user_signed_in', { method: 'email' });
      const redirect = sessionStorage.getItem('auth_return') || '/account';
      sessionStorage.removeItem('auth_return');
      window.location.href = redirect;
    }
  };
  signInWithGoogle = async () => {
    posthog.capture('google_sign_in_clicked');
    await authClient.signInSocial('google');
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
      posthog.capture('user_signed_up');
      const redirect = sessionStorage.getItem('auth_return') || '/account';
      sessionStorage.removeItem('auth_return');
      window.location.href = redirect;
    }
  };
  signOut = async () => {
    posthog.reset();
    await authClient.signOut();
    // Reload so data-init re-fetches /api/auth/initial-state and the
    // page renders in the signed-out state.
    window.location.reload();
  };
  openPortal = async () => {
    posthog.capture('portal_opened');
    await authClient.openPortal();
  };
`;
