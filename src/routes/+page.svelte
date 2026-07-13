<section id="lead-collector" class="min-h-screen flex items-center justify-center bg-gray-50">
  <div class="max-w-md w-full mx-auto p-8 bg-white rounded-lg shadow-md" data-signals="email:'' submitted:false">
    <h1 class="text-3xl font-bold mb-2">Join the Waitlist</h1>
    <p class="text-gray-600 mb-6">Get early access to our premium platform.</p>

    <div data-show="submitted">
      <p class="text-green-600 font-medium">Success! Check your email for access instructions.</p>
    </div>

    <div data-show="!submitted">
      <form data-on-submit="@post('/api/collect-email')" data-target="#lead-collector" data-swap="innerHTML">
        <input
          type="email"
          name="email"
          placeholder="you@example.com"
          data-bind="email"
          class="w-full px-4 py-2 mb-4 border border-gray-300 rounded"
          required
        />
        <button
          type="submit"
          data-attr-disabled="!$email || !$email.includes('@')"
          class="w-full bg-blue-600 text-white py-2 rounded disabled:opacity-50"
        >
          Get Early Access
        </button>
      </form>
    </div>
  </div>
</section>