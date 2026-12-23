import type { FunctionUnit } from "./complexity.js";
import { type Range, spansLine, startsAfter } from "./position.js";

/**
 * The parts of an Istanbul file coverage record that this tool reads.
 * The Vitest v8 provider reports statements per line, so this tool matches by line.
 */
export interface FileCoverage {
  statementMap: Record<string, Range>;
  s: Record<string, number>;
  fnMap: Record<string, { loc: Range }>;
  f: Record<string, number>;
}

interface Tally {
  total: number;
  covered: number;
}

/** The innermost unit on the line: the one that starts last. */
function ownerOf(units: readonly FunctionUnit[], line: number): FunctionUnit | undefined {
  return units
    .filter((unit) => spansLine(unit, line))
    .reduce<FunctionUnit | undefined>(
      (best, unit) => (best && !startsAfter(unit, best) ? best : unit),
      undefined,
    );
}

function addHit(tally: Tally, hits: number): void {
  tally.total += 1;
  tally.covered += hits > 0 ? 1 : 0;
}

function tallyStatements(
  units: readonly FunctionUnit[],
  file: FileCoverage,
): Map<FunctionUnit, Tally> {
  const tallies = new Map<FunctionUnit, Tally>(units.map((u) => [u, { total: 0, covered: 0 }]));
  for (const [id, range] of Object.entries(file.statementMap)) {
    const owner = ownerOf(units, range.start.line);
    const tally = owner && tallies.get(owner);
    if (tally) addHit(tally, file.s[id] ?? 0);
  }
  return tallies;
}

/** True when a function that starts inside the unit ran at least once. */
function functionRan(unit: FunctionUnit, file: FileCoverage): boolean {
  return Object.entries(file.fnMap).some(
    ([id, fn]) => spansLine(unit, fn.loc.start.line) && (file.f[id] ?? 0) > 0,
  );
}

function ratio(unit: FunctionUnit, tally: Tally | undefined, file: FileCoverage): number {
  if (tally && tally.total > 0) return tally.covered / tally.total;
  return functionRan(unit, file) ? 1 : 0;
}

/**
 * Coverage fraction (0 to 1) for each unit. A statement line counts for the innermost
 * unit on that line. A unit with no statement line uses function hit counts.
 */
export function unitCoverage(
  units: readonly FunctionUnit[],
  file: FileCoverage,
): Map<FunctionUnit, number> {
  const tallies = tallyStatements(units, file);
  return new Map(units.map((unit) => [unit, ratio(unit, tallies.get(unit), file)]));
}
