/** A bot ID starts with a letter or a digit. It has at most 64 letters, digits, dots, hyphens or underscores. */
const BOT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

const URL_PREFIX = "grokbot://app/v1/agent?id=";

/** True when the bot ID is on the allowlist. */
export function isSafeBotId(botId: string): boolean {
  return BOT_ID_PATTERN.test(botId);
}

/** Make the Grok Bot URL of a bot. Throw an Error when the bot ID is not on the allowlist. */
export function botUrl(botId: string): string {
  if (!isSafeBotId(botId)) throw new Error("The bot ID is not allowed.");
  return `${URL_PREFIX}${botId}`;
}
