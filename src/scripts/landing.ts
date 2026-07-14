// Landing-only JS — Swiper hero init + waitlist modal + donate modal + PostHog tracking.
//
// Modal pattern: native <dialog> via .showModal() / .close(). Focus trap and
// ESC-to-close are handled by the browser. Backdrop click closes the
// dialog (centralized).
//
// Auth-client globals (authClient.collectEmail, authClient.checkout, the
// Lemon.js event hook, window.checkout, window.openPortal) live in
// src/scripts/shared.ts and are inherited by every page-load.

export const landingScript = `
  if (typeof posthog !== 'undefined') {
    posthog.capture('page_viewed', { page: 'landing' });
  }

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

  // ---------------------------------------------------------------------
  // Modal open / close
  // ---------------------------------------------------------------------
  // NOTE: do NOT declare 'const authDialog' here — the auth-dialog element
  // is created by shared.ts and shared.ts already has its own (script-scoped)
  // const of the same name. A second declaration here would throw
  // 'SyntaxError: Identifier authDialog has already been declared' in
  // the browser. Always look up dialog elements inline via
  // 'document.getElementById(...)' rather than holding a script-local
  // reference.
  const waitlistDialog = document.getElementById('waitlist-dialog');
  const donateDialog = document.getElementById('donate-dialog');

  document.getElementById('open-waitlist-btn')?.addEventListener('click', () => {
    if (typeof posthog !== 'undefined') posthog.capture('waitlist_modal_opened');
    waitlistDialog?.showModal();
  });
  document.getElementById('open-donate-btn')?.addEventListener('click', () => {
    if (typeof posthog !== 'undefined') posthog.capture('donate_modal_opened');
    donateDialog?.showModal();
  });

  // Backdrop click closes any open dialog (native dialogs already ESC-close).
  [waitlistDialog, donateDialog].forEach((d) => {
    if (!d) return;
    d.addEventListener('click', (e) => {
      // The dialog element itself sits behind the backdrop. A click whose
      // target is the dialog element (not its children) = backdrop click.
      if (e.target === d) d.close();
    });
  });

  // ---------------------------------------------------------------------
  // Donate chip selection  (purely cosmetic highlight + amount fill)
  // ---------------------------------------------------------------------
  const donateAmountInput = document.getElementById('donate-amount');
  const donateChips = document.querySelectorAll('[data-donate-amount]');
  // Custom-touched: disable chip highlight when user types a non-chip value.
  let amountCustomized = false;
  donateAmountInput?.addEventListener('input', () => {
    amountCustomized = true;
    donateChips.forEach((c) => {
      c.classList.toggle(
        'is-selected',
        c.dataset.donateAmount === donateAmountInput.value
      );
    });
  });
  donateChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      amountCustomized = false;
      if (donateAmountInput) donateAmountInput.value = chip.dataset.donateAmount;
      donateChips.forEach((c) => c.classList.remove('is-selected'));
      chip.classList.add('is-selected');
      // Focus the submit so keyboard users can press Enter to confirm.
      document.getElementById('donate-submit')?.focus();
    });
  });
  void amountCustomized; // referenced for clarity; kept for future use

  // ---------------------------------------------------------------------
  // Waitlist form submit  (Turnstile → /api/collect-email)
  // ---------------------------------------------------------------------
  const TURNSTILE_VERIFY_URL = 'https://turnstile-siteverify-rfweb.cptkong1.workers.dev';
  const waitlistForm = document.getElementById('waitlist-form');
  const waitlistStatus = document.getElementById('waitlist-status');
  const waitlistSuccess = document.getElementById('waitlist-success');

  waitlistForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    if (!submitBtn) return;
    submitBtn.disabled = true;
    if (waitlistStatus) { waitlistStatus.hidden = true; waitlistStatus.textContent = ''; }
    if (waitlistSuccess) waitlistSuccess.hidden = true;

    // 1. Turnstile token present?
    const token = form.querySelector('[name="cf-turnstile-response"]')?.value;
    if (!token) {
      if (typeof turnstile !== 'undefined') turnstile.reset();
      if (waitlistStatus) {
        waitlistStatus.textContent = 'Please complete the CAPTCHA.';
        waitlistStatus.hidden = false;
      }
      submitBtn.disabled = false;
      return;
    }

    // 2. Verify the token server-side.
    try {
      const verifyResp = await fetch(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const verifyData = await verifyResp.json();
      if (!verifyData.success) {
        if (typeof turnstile !== 'undefined') turnstile.reset();
        if (waitlistStatus) {
          waitlistStatus.textContent = 'Verification failed. Please try again.';
          waitlistStatus.hidden = false;
        }
        submitBtn.disabled = false;
        return;
      }
    } catch {
      if (typeof turnstile !== 'undefined') turnstile.reset();
      if (waitlistStatus) {
        waitlistStatus.textContent = 'Verification failed. Please try again.';
        waitlistStatus.hidden = false;
      }
      submitBtn.disabled = false;
      return;
    }

    // 3. Persist the email through Pages Function → KV (LEADS namespace).
    const email = form.querySelector('input[name="email"]').value;
    let result;
    try {
      if (typeof posthog !== 'undefined') posthog.capture('waitlist_email_submitted');
      result = await authClient.collectEmail(email);
    } catch (err) {
      if (typeof turnstile !== 'undefined') turnstile.reset();
      if (waitlistStatus) {
        waitlistStatus.textContent = 'Submission failed. Please try again.';
        waitlistStatus.hidden = false;
      }
      submitBtn.disabled = false;
      return;
    }

    // 4. Show the success message from the API (HTML fragment) and lock the form.
    form.querySelector('input[name="email"]').value = '';
    if (typeof turnstile !== 'undefined') turnstile.reset();
    if (waitlistSuccess) {
      waitlistSuccess.innerHTML = result;
      waitlistSuccess.hidden = false;
    }
    // Replace the submit button with a "Close" button so the user can dismiss.
    submitBtn.textContent = 'Close';
    submitBtn.disabled = false;
    submitBtn.onclick = (ev) => { ev.preventDefault(); waitlistDialog?.close(); };
  });

  // ---------------------------------------------------------------------
  // Donate form submit  (/api/checkout?slug=donate → LS overlay)
  // ---------------------------------------------------------------------
  const donateForm = document.getElementById('donate-form');
  const donateStatus = document.getElementById('donate-status');

  donateForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (!submitBtn) return;
    // Disable IMMEDIATELY (synchronously, before any await) so a rapid
    // double-click can't fire /api/checkout twice — that endpoint creates
    // a fresh LS checkout on every call, leading to duplicate overlays.
    submitBtn.disabled = true;
    const dollars = parseFloat(donateAmountInput?.value || '10');
    const amount = Math.max(3, Math.min(500, dollars || 10)) * 100; // cents
    if (typeof posthog !== 'undefined') posthog.capture('donation_initiated', { amount_dollars: dollars });
    if (donateStatus) { donateStatus.hidden = true; donateStatus.textContent = ''; }

    let data;
    try {
      data = await authClient.checkout('donate', amount);
    } catch (err) {
      if (donateStatus) {
        donateStatus.textContent = 'Network error. Please try again.';
        donateStatus.hidden = false;
      }
      submitBtn.disabled = false;
      return;
    }

    // Server returned no URL — most likely "Sign in required" since /api/checkout
    // rejects unauthenticated callers. Open the auth dialog and close donate.
    if (!data || !data.url) {
      const errMsg = (data && data.error) ? data.error : 'Could not start checkout.';
      if (donateStatus) {
        donateStatus.textContent = errMsg + (errMsg.includes('Sign in')
          ? ' Use the sign-in dialog to continue.'
          : '');
        donateStatus.hidden = false;
      }
      // Inline lookup — authDialog isn't on window (it's a script-local const
      // in shared.js), so we read it from the DOM tree here.
      if (errMsg.includes('Sign in') && document.getElementById('auth-dialog')) {
        donateDialog?.close();
        document.getElementById('auth-dialog').showModal();
      }
      submitBtn.disabled = false;
      return;
    }

    // Success — close donate modal and hand off to Lemon.js overlay.
    donateDialog?.close();
    submitBtn.disabled = false;
    if (typeof LemonSqueezy !== 'undefined' && LemonSqueezy.Url) {
      LemonSqueezy.Url.Open(data.url);
    } else {
      window.location.href = data.url;
    }
  });
`;
