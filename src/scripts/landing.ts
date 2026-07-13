export const landingScript = `
  posthog.capture('page_viewed', { page: 'landing' });
  posthog.capture('waitlist_form_viewed');

  const SITEVERIFY_URL = 'https://turnstile-siteverify-rfweb.cptkong1.workers.dev';

  // Swiper hero slider
  if (typeof Swiper !== 'undefined') {
    new Swiper('.hero-swiper', {
      loop: true,
      autoplay: { delay: 5000, disableOnInteraction: false },
      pagination: { el: '.swiper-pagination', clickable: true },
      effect: 'fade',
      fadeEffect: { crossFade: true },
      parallax: true,
      speed: 800,
    });
  }

  const authClient = {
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
      const resp = await fetch(this.baseURL + '/api/auth/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body)
      });
      const data = await resp.json();
      if (data.url) window.location.href = data.url;
      return data;
    }
  };
  // Read the email directly from the input. Bare $email in a regular
  // <script> does not reach Datastar's per-element signal store (that is
  // only accessible from inside data-* expression context).
  collectEmail = async (e) => {
    e.preventDefault();
    const form = e.target;

    // Validate Turnstile token first — gate the existing handler on success.
    const token = form.querySelector('[name="cf-turnstile-response"]')?.value;
    if (!token) {
      turnstile.reset();
      document.getElementById('lead-collector').innerHTML =
        '<p class="status status--error">Please complete the CAPTCHA.</p>';
      return;
    }

    try {
      const verifyResp = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const verifyData = await verifyResp.json();
      if (!verifyData.success) {
        turnstile.reset();
        document.getElementById('lead-collector').innerHTML =
          '<p class="status status--error">Verification failed. Please try again.</p>';
        return;
      }
    } catch {
      turnstile.reset();
      document.getElementById('lead-collector').innerHTML =
        '<p class="status status--error">Verification failed. Please try again.</p>';
      return;
    }

    // Existing handler logic runs here, unchanged.
    const email = form.querySelector('input[name="email"]').value;
    posthog.capture('email_collected');
    const result = await authClient.collectEmail(email);
    // Replace the form with the success message and disable further input.
    document.getElementById('lead-collector').innerHTML = result;
  };
  donate = async (amountDollars) => {
    const dollars = Math.max(1, parseFloat(amountDollars) || 10);
    const amount = Math.round(dollars * 100);
    posthog.capture('donation_initiated', { amount_dollars: dollars });
    const data = await authClient.checkout('donate', amount);
    if (!data.url) {
      document.getElementById('donate-collector').innerHTML =
        '<p class="status status--error">Sign in to donate, or <a href="/account">create an account</a>.</p>';
    }
  };
`;
