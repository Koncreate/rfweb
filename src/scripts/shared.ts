export const sharedScript = `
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
`;
