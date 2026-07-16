

export const isString = (v: unknown): v is string => typeof v === "string";

export const str = (v: unknown, d: string): string => isString(v) ? v : d;

export const bool = (v: unknown): boolean => Boolean(v);
