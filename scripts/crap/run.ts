import type { SourceFile } from "ts-morph";
import { findFunctionUnits } from "./complexity.js";
import { type FileCoverage, unitCoverage } from "./coverage.js";
import { crapScore, isFailing } from "./score.js";

/** The CRAP result for one function. */
export interface UnitReport {
  file: string;
  name: string;
  line: number;
  complexity: number;
  coverage: number;
  crap: number;
}

/** Side effects that the runner needs. Tests use fakes. */
export interface CrapIo {
  readCoverage(): Record<string, FileCoverage>;
  loadSource(path: string): SourceFile;
  log(message: string): void;
}

/** Compute the CRAP score of every function in one file. */
export function analyzeFile(
  path: string,
  source: SourceFile,
  coverage: FileCoverage,
): UnitReport[] {
  const units = findFunctionUnits(source);
  const covered = unitCoverage(units, coverage);
  return units.map((unit) => {
    const fraction = covered.get(unit) ?? 0;
    return {
      file: path,
      name: unit.name,
      line: unit.start.line,
      complexity: unit.complexity,
      coverage: fraction,
      crap: crapScore(unit.complexity, fraction),
    };
  });
}

export function formatReport(report: UnitReport): string {
  const percent = (report.coverage * 100).toFixed(0);
  return `${report.file}:${report.line} ${report.name} CC=${report.complexity} cov=${percent}% CRAP=${report.crap.toFixed(2)}`;
}

/** Run the gate. Return 0 when every function passes, else 1. */
export function runCrapCheck(io: CrapIo): number {
  const files = Object.entries(io.readCoverage());
  const reports = files.flatMap(([path, coverage]) =>
    analyzeFile(path, io.loadSource(path), coverage),
  );
  const failures = reports.filter((report) => isFailing(report.crap));
  for (const failure of failures) io.log(`FAIL ${formatReport(failure)}`);
  io.log(`crap: ${reports.length} functions checked, ${failures.length} failed`);
  return failures.length === 0 ? 0 : 1;
}
