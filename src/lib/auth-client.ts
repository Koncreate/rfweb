/// Auth client helper for front-end usage
export class BetterAuthClient {
  private baseURL: string;

  constructor(baseURL: string = window.location.origin) {
    this.baseURL = baseURL;
  }

  async signInEmail(email: string, password: string) {
    const resp = await fetch(`${this.baseURL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include",
    });
    return resp.json();
  }

  async signUpEmail(email: string, password: string, name?: string) {
    const resp = await fetch(`${this.baseURL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name }),
      credentials: "include",
    });
    return resp.json();
  }

  async signInSocial(provider: string) {
    const resp = await fetch(`${this.baseURL}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider }),
      credentials: "include",
    });
    const data = await resp.json();
    if (data.url) {
      window.location.href = data.url;
    }
    return data;
  }

  async getSession() {
    const resp = await fetch(`${this.baseURL}/api/auth/get-session`, {
      method: "GET",
      credentials: "include",
    });
    return resp.json();
  }

  async signOut() {
    const resp = await fetch(`${this.baseURL}/api/auth/sign-out`, {
      method: "POST",
      credentials: "include",
    });
    return resp.json();
  }

  // Polar checkout
  async checkout(options: { slug?: string; products?: string[] }) {
    const resp = await fetch(`${this.baseURL}/api/auth/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(options),
    });
    const data = await resp.json();
    if (data.url) {
      window.location.href = data.url;
    }
    return data;
  }

  // Polar customer state
  async getCustomerState() {
    const resp = await fetch(`${this.baseURL}/api/auth/customer/state`, {
      method: "GET",
      credentials: "include",
    });
    return resp.json();
  }

  // Polar portal
  async openCustomerPortal() {
    const resp = await fetch(`${this.baseURL}/api/auth/customer/portal`, {
      method: "GET",
      credentials: "include",
    });
    const data = await resp.json();
    if (data.url) {
      window.location.href = data.url;
    }
    return data;
  }
}

// Global client instance
export const authClient = new BetterAuthClient();