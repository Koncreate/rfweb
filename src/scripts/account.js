if (typeof posthog !== 'undefined') posthog.capture('page_viewed', { page: 'account' });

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
