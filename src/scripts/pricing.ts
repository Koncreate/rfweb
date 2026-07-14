// Pricing-only JS — global checkout/openPortal/Lemon.js hooks live in
// shared.js (loaded on every page). This file just records the page-viewed
// event for analytics.
export const pricingScript = `
  if (typeof posthog !== 'undefined') {
    posthog.capture('page_viewed', { page: 'pricing' });
  }
`;
