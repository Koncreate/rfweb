// ---------------------------------------------------------------------------
// Smoke test — locks in the .hero-swiper squash fix.
// ---------------------------------------------------------------------------
// Background: Swiper 11 with `loop: true` + `parallax: true` + `effect: 'fade'`
// was computing a virtual container width of 33,554,432px (2^25) when
// unconstrained. The overflow bubbled up .page-shell → body and squashed
// the entire layout on small viewports.
//
// Fix: width: 100% + max-width: 100% + contain: layout on .hero-swiper.
// This test asserts: at five representative viewport widths, the swiper
// bounding rect does not exceed the viewport, AND the document does not
// introduce horizontal scrollbar (htmlOverflow === 0), AND the swiper is
// constrained to its .hero--fullscreen parent.
//
// If a future Swiper upgrade / config change reintroduces the overflow,
// one of these assertions fails and the squash bug is caught before it
// reaches production.

import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "iPhone SE (375×667)", width: 375, height: 667 },
  { name: "tablet (768×1024)", width: 768, height: 1024 },
  { name: "laptop (1024×768)", width: 1024, height: 768 },
  { name: "desktop (1280×800)", width: 1280, height: 800 },
  { name: "4K (3840×2160)", width: 3840, height: 2160 },
] as const;

for (const vp of VIEWPORTS) {
  test(`hero-swiper fits viewport — ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/");
    // Swiper must initialise (proves the defer ordering still holds).
    // 10s headroom for CI: defer queue + CDN fetch + Swiper slide calc
    // can spike under load.
    await page.waitForFunction(
      () => typeof window.Swiper !== "undefined",
      { timeout: 10_000 },
    );
    // Belt-and-suspenders: the Swiper bundle might load (window.Swiper defined)
    // but landing.js could still fail to call `new Swiper(...)` — e.g. if the
    // defer ordering broke again. Wait for the actual instance to attach to
    // .hero-swiper before measuring.
    await page.waitForFunction(
      () =>
        !!(document.querySelector(".hero-swiper") as HTMLElement & { swiper?: unknown })?.swiper,
      { timeout: 5_000 },
    );

    const sizes = await page.evaluate(() => {
      const vp = window.innerWidth;
      const swEl = document.querySelector<HTMLElement>(".hero-swiper");
      const parentEl = document.querySelector<HTMLElement>(".hero--fullscreen");
      const shellEl = document.querySelector<HTMLElement>(".page-shell");
      const swiperRect = swEl?.getBoundingClientRect();
      const parentRect = parentEl?.getBoundingClientRect();
      const shellRect = shellEl?.getBoundingClientRect();
      const swiperCs = swEl ? getComputedStyle(swEl) : null;
      return {
        viewportWidth: vp,
        heroSwiperRect: swiperRect
          ? { width: swiperRect.width, left: swiperRect.left, right: vp - swiperRect.right }
          : null,
        heroParentRect: parentRect ? { width: parentRect.width } : null,
        pageShellRect: shellRect
          ? { width: shellRect.width, left: shellRect.left, right: vp - shellRect.right }
          : null,
        htmlOverflow: document.documentElement.scrollWidth - window.innerWidth,
        // getComputedStyle.width returns the RESOLVED px value (e.g. "343px"),
        // never the declared "100%" — that's how the computed-style API works.
        // We assert semantic constraint (swiper ≤ parent) below instead.
        swiperContain: swiperCs?.contain ?? null,
      };
    });

    // 1. The squash diagnosis: hero-swiper MUST NOT exceed viewport.
    //    The 33,554,432px bug is the regression we are guarding.
    expect(
      sizes.heroSwiperRect?.width,
      `${vp.name}: .hero-swiper width (${sizes.heroSwiperRect?.width}) should be ≤ viewport (${vp.width})`,
    ).toBeLessThanOrEqual(sizes.viewportWidth);

    // 2. No horizontal scrollbar. If this fails, overflow cascaded somewhere
    //    even if .hero-swiper itself is constrained.
    expect(
      sizes.htmlOverflow,
      `${vp.name}: html scrollWidth - innerWidth should be 0 (got ${sizes.htmlOverflow})`,
    ).toBe(0);

    // 3. The defensive CSS actually constrains the swiper to its parent.
    //    width: 100% resolves to parent content width; the 33M-px bug was
    //    that this constraint was MISSING, so the swiper ballooned to the
    //    virtual slide width. (We can't assert the string "100%" — see
    //    getComputedStyle note above — but we can assert the constraint
    //    it produces: swiper is no wider than its .hero--fullscreen parent.)
    //    Two-sided: also assert ≥ 0.8 × parent, so a swiper collapsed to 1px
    //    (a different regression) would fail this guard too. (0.8 floor
    //    instead of 0.9 because at iPhone SE the actual ratio is ~0.914,
    //    leaving no margin for sub-pixel rounding across browser updates.)
    const parentWidth = sizes.heroParentRect?.width ?? 0;
    expect(
      sizes.heroSwiperRect?.width,
      `${vp.name}: .hero-swiper (${sizes.heroSwiperRect?.width}) should be ≤ .hero--fullscreen parent (${parentWidth})`,
    ).toBeLessThanOrEqual(parentWidth);
    expect(
      sizes.heroSwiperRect?.width,
      `${vp.name}: .hero-swiper (${sizes.heroSwiperRect?.width}) should be ≥ 80% of .hero--fullscreen parent (${parentWidth}) — a 1px width would be a different regression`,
    ).toBeGreaterThanOrEqual(parentWidth * 0.8);

    // 4. `contain: layout` is a discrete longhand value (the strong fix that
    //    makes .hero-swiper a layout containment boundary). Lock it in so a
    //    future edit removing it would fail the test.
    expect(
      sizes.swiperContain,
      `${vp.name}: getComputedStyle(.hero-swiper).contain should be "layout" (got "${sizes.swiperContain}")`,
    ).toBe("layout");

    // 5. .page-shell still spans the viewport (or caps at --max-w 72rem on
    //    desktop, which is 1152px — narrower than 1280/3840 viewports by design).
    if (vp.width <= 1152) {
      expect(sizes.pageShellRect?.width).toBe(vp.width);
    } else {
      // On widescreen (1280, 3840): page-shell = 72rem = 1152px (from
      // .page-shell { inline-size: min(100%, 72rem) }).
      expect(sizes.pageShellRect?.width).toBe(1152);
    }
  });
}
