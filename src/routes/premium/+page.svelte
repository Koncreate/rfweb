<script>
  import { onMount } from 'svelte';
  import { Clerk } from '@clerk/clerk-js';

  let isLoaded = false;
  let user: any = null;
  let isPremium = false;

  onMount(async () => {
    const clerk = await Clerk.load({ publishableKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY });
    if (clerk.user) {
      user = clerk.user;
      isPremium = clerk.user.publicMetadata?.tier === 'premium';
    }
    isLoaded = true;
  });
</script>

{#if !isLoaded}
  <div class="min-h-screen flex items-center justify-center">
    <div class="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full"></div>
  </div>
{:else if !user}
  <section class="min-h-screen flex items-center justify-center bg-gray-50">
    <div class="max-w-md w-full mx-auto p-8 bg-white rounded-lg shadow-md text-center">
      <h1 class="text-3xl font-bold mb-4">Premium Access Required</h1>
      <p class="text-gray-600 mb-6">Sign in to access premium content.</p>
      <a href="/login" class="inline-block bg-blue-600 text-white px-6 py-2 rounded">Sign In</a>
    </div>
  </section>
{:else if isPremium}
  <section class="min-h-screen bg-gray-50 py-12">
    <div class="max-w-4xl mx-auto px-4">
      <h1 class="text-4xl font-bold mb-8">Premium Content</h1>

      <div class="bg-white rounded-lg shadow-md p-8 mb-8">
        <h2 class="text-2xl font-semibold mb-4">Game Launcher Download</h2>
        <p class="text-gray-600 mb-6">Download your game launcher below.</p>
        <a
          href="https://your-cdn.com/game-launcher.exe"
          class="inline-block bg-green-600 text-white px-8 py-3 rounded font-medium"
          download
        >
          Download Launcher
        </a>
      </div>
    </div>
  </section>
{:else}
  <section class="min-h-screen flex items-center justify-center bg-gray-50">
    <div class="max-w-md w-full mx-auto p-8 bg-white rounded-lg shadow-md text-center">
      <h1 class="text-3xl font-bold mb-4">Upgrade to Premium</h1>
      <p class="text-gray-600 mb-6">Choose your plan to unlock exclusive content.</p>

      <div class="space-y-4">
        <button
          data-on-click="@post('/api/create-checkout').body({tier: 'conscript'})"
          class="w-full bg-blue-600 text-white py-3 rounded font-medium"
        >
          Conscript - $5/mo
        </button>
        <button
          data-on-click="@post('/api/create-checkout').body({tier: 'knights'})"
          class="w-full bg-purple-600 text-white py-3 rounded font-medium"
        >
          Knights - $10/mo
        </button>
        <button
          data-on-click="@post('/api/create-checkout').body({tier: 'command'})"
          class="w-full bg-indigo-600 text-white py-3 rounded font-medium"
        >
          Command - $20/mo
        </button>
      </div>
    </div>
  </section>
{/if}