
export function getTurnstileToken(request: Request): string | null {
  return request.headers.get("x-turnstile-token");
}

export async function verifyTurnstile(token: string): Promise<boolean> {
  if (!token || typeof token !== "string") return false;

  const TURNSTILE_VERIFY_URL =
    "https://turnstile-siteverify-rfweb.cptkong1.workers.dev";

  try {
    const resp = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });

    if (!resp.ok) return false;

    const data = (await resp.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
