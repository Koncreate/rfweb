// Type guard. Used by str below for value extraction, and directly by
// handleHealth for the field-type assertion — the typeof === "string"
// check lives in exactly one place.
export const isString = (v: unknown): v is string => typeof v === "string";

// Type guard with default. Coerces an unknown value to a string, falling
// back to a known default if the value is missing or the wrong type.
// Centralizes the typeof === "string" ? value : default pattern used by
// the SSE handlers to decouple the page from better-auth's response shapes
// — if better-auth renames or moves a field, only handleInitialState needs
// updating, and this helper keeps the coercion logic in one place.
export const str = (v: unknown, d: string): string => isString(v) ? v : d;

// Coercion helper. Converts an unknown value to a boolean using JS
// truthiness. Used by handleInitialState to surface the
// hasActiveSubscription signal (true iff customerState has a non-empty
// activeSubscriptions array).
export const bool = (v: unknown): boolean => Boolean(v);
