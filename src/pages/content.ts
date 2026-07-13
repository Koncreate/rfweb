import { pageShell } from "./shared";

const contentBody = `
  <header class="stack">
    <h1>Operations Room</h1>
    <p class="ink-faint">Subscriber-only content. You are cleared.</p>
  </header>

  <section>
    <h2>Latest dev build</h2>
    <dl class="benefits">
      <div>
        <dt>Build 0.4.2 — Week 28</dt>
        <dd>Fixed collision detection on terrain meshes. New weapon balancing pass for the Mk.IV rifle. Patch notes attached.</dd>
      </div>
      <div>
        <dt>Build 0.4.1 — Week 27</dt>
        <dd>Introduced squad formations. Enhanced render distance for LOD-2 assets. Memory optimization for 32-player lobbies.</dd>
      </div>
    </dl>
  </section>

  <section>
    <h2>Squad channel</h2>
    <p>Direct line to the development room is active. Squad coordination happens here first — new orders drop Friday at 1800Z.</p>
    <div class="row">
      <a href="/account" class="ink-faint">View your subscription &rarr;</a>
    </div>
  </section>
`;

export const contentScript = `
  posthog.capture('page_viewed', { page: 'content' });
`;

export const contentPage = pageShell({
  title: "Operations Room: Rhodesian Front",
  current: "/content",
  body: contentBody,
  scripts: '<script src="/content.js"></script>',
});
