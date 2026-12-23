/** A code unit fails the gate when its CRAP score is this value or higher. */
export const CRAP_THRESHOLD = 6;

/**
 * CRAP = CC^2 * (1 - cov)^3 + CC
 * @param complexity Cyclomatic complexity (CC), at least 1.
 * @param coverage Covered fraction from 0 to 1.
 */
export function crapScore(complexity: number, coverage: number): number {
  return complexity ** 2 * (1 - coverage) ** 3 + complexity;
}

export function isFailing(score: number): boolean {
  return score >= CRAP_THRESHOLD;
}
