export const pricingScript = `
  // Safe PostHog wrapper — prevents ReferenceError if posthog is blocked
  // (e.g. by an adblocker), which would halt all script execution including
  // event listener registration for the billing toggle.
  const track = (event, props) => {
    if (typeof posthog !== 'undefined') posthog.capture(event, props);
  };
  track('page_viewed', { page: 'pricing' });

  const authClient = {
    baseURL: window.location.origin,
    async checkout(plan) {
      try {
        const resp = await fetch(this.baseURL + '/api/auth/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ slug: plan })
        });
        const data = await resp.json();
        if (data.url) {
          track('checkout_api_success', { plan, checkout_url: data.url });
          track('polar_checkout_loaded', { plan });
          window.location.href = data.url;
        } else {
          track('checkout_api_error', { plan, status: resp.status, error: data.message || 'No checkout URL returned' });
        }
        return data;
      } catch (err) {
        track('checkout_api_error', { plan, error: err.message || 'Network error' });
        return {};
      }
    },
    async openPortal() {
      const resp = await fetch(this.baseURL + '/api/auth/customer/portal', { method: 'GET', credentials: 'include' });
      const data = await resp.json();
      if (data.url) window.location.href = data.url;
      return data;
    }
  };
  // NOTE: initial session/customerState is loaded declaratively by
  // data-init="@get('/api/auth/initial-state')" on the data-signals div
  // (the IIFE we used to have here was a no-op: bare $foo assignments in a
  // regular <script> do not reach Datastar's per-element signal store).
  checkout = async (plan) => {
    track('checkout_clicked', { plan });
    const data = await authClient.checkout(plan);
    if (!data.url) window.location.href = '/account?return=' + encodeURIComponent(window.location.pathname);
  };
  openPortal = async () => {
    track('portal_opened');
    await authClient.openPortal();
  };
`;
