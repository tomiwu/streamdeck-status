export interface ParsedMarkdown {
  fields: Record<string, string>;
  body: string;
}

const DELIMITER = "---";

function parseField(line: string): [string, string] | undefined {
  const match = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line.trim());
  if (!match) return undefined;
  return [(match[1] ?? "").toLowerCase(), unquote(match[2] ?? "")];
}

function unquote(value: string): string {
  const match = /^(["'])(.*)\1$/.exec(value.trim());
  return match ? (match[2] ?? "") : value.trim();
}

function parseFields(lines: readonly string[]): Record<string, string> {
  const pairs = lines
    .map(parseField)
    .filter((pair): pair is [string, string] => pair !== undefined);
  return Object.fromEntries(pairs);
}

/**
 * Split a markdown file into frontmatter fields and body.
 * A file without a closed frontmatter block has no fields.
 */
export function parseMarkdown(text: string): ParsedMarkdown {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === DELIMITER);
  if (lines[0]?.trim() !== DELIMITER || end < 0) return { fields: {}, body: lines.join("\n") };
  return { fields: parseFields(lines.slice(1, end)), body: lines.slice(end + 1).join("\n") };
}
