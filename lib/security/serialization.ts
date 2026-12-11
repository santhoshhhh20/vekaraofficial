export function escapeSheetCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function serializeJsonLd(value: unknown): string {
  const escapes: Record<string, string> = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029" };
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, character => escapes[character]);
}

export function safeRelativeRedirect(value: string | null, fallback = "/account"): string {
  if (!value) return fallback;
  let decoded = value;
  try {
    // Validate nested encoding too; return the original only after every layer is safe.
    for (let i = 0; i < 5; i += 1) {
      if (!decoded.startsWith("/") || decoded.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(decoded)) return fallback;
      const next = decodeURIComponent(decoded);
      if (next === decoded) return value;
      decoded = next;
    }
  } catch { return fallback; }
  return fallback;
}
