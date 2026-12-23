/** A source position. `line` starts at 1. `column` starts at 0. */
export interface Position {
  line: number;
  column: number;
}

/** A source range. */
export interface Range {
  start: Position;
  end: Position;
}

/** True when the line is between the first and last line of the range. */
export function spansLine(range: Range, line: number): boolean {
  return range.start.line <= line && line <= range.end.line;
}

/** True when `a` begins after `b` begins. */
export function startsAfter(a: Range, b: Range): boolean {
  const lines = a.start.line - b.start.line;
  return lines > 0 || (lines === 0 && a.start.column > b.start.column);
}
