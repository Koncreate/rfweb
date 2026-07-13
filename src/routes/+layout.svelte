<script>
  // Import Clerk and Datastar
  import { Clerk } from '@clerk/clerk-js';
  import { onMount } from 'svelte';
  import { load as loadDatastar } from 'datastar';

  onMount(async () => {
    await loadDatastar();
    await Clerk.load({ publishableKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY });
  });
</script>

<main>
  <slot />
</main>

<style>
  main {
    min-height: 100vh;
    font-family: system-ui, sans-serif;
  }
</style>