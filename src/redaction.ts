const REDACTED = "[REDACTED]";

/** Patterns that match secrets. Each pattern must have the global flag. */
const SECRET_PATTERNS: readonly RegExp[] = [
  // GitHub fine-grained personal access token.
  /github_pat_[A-Za-z0-9_]{22,}/g,
  // GitHub classic token (PAT, OAuth, user, server, refresh).
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
  // Bearer credential.
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  // Basic or token credential. It must follow "Authorization:" so that prose is not changed.
  /(?<=\bAuthorization\s*[:=]\s*)(?:Basic|token)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  // Key-value pair such as token=abc or api_key: abc.
  /\b(?:access_token|api[_-]?key|auth[_-]?token|secret|token|password)\b\s*[=:]\s*\S+/gi,
];

/** Replace every secret in the text with a fixed marker. */
export function redact(text: string): string {
  return SECRET_PATTERNS.reduce((result, pattern) => result.replace(pattern, REDACTED), text);
}
