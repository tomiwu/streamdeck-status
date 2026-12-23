# CLAUDE.md

TypeScript (strict, ESM) on Node.js 22. It drives an Elgato Stream Deck over USB HID. See `docs/PRD.md` for the product.

## Rules

- Write code, comments, commits and docs in Simplified Technical English (ASD-STE100).
- Keep every function at CRAP below 6. Use small functions. Put logic in functions with unit tests.
- Tests use in-memory fakes and invented data. Tests must not use USB hardware or the live network or GitHub API.
- Never commit secrets or personal data. Build fake tokens in tests at run time (for example `"ghp" + "_" + ...`).
- Do not add "skip if missing" steps to CI.

## Commands

| Command                 | Purpose                                      |
| ----------------------- | -------------------------------------------- |
| `npm run format`        | Check format (Biome). `format:fix` fixes it. |
| `npm run lint`          | Lint (Biome).                                |
| `npm run typecheck`     | Type check (`tsc --noEmit`).                 |
| `npm test`              | Unit tests (Vitest).                         |
| `npm run test:coverage` | Tests with v8 coverage in `coverage/`.       |
| `npm run crap`          | CRAP gate. Run after `test:coverage`.        |
| `./scripts/precommit.sh`| All checks in CI order.                      |

## Layout

- `src/`: product code. Tests sit next to code as `*.test.ts`.
- `scripts/crap-check.ts`: entry for the CRAP gate. Logic is in `scripts/crap/`.
- `.github/workflows/ci.yml`: jobs `format`, `lint`, `typecheck`, `test`, `crap`.

## CRAP gate

`CRAP = CC^2 * (1 - cov)^3 + CC`. CC comes from `ts-morph`. Coverage comes from Vitest v8 (`coverage/coverage-final.json`), matched by line, because the v8 provider reports statements per line. The gate fails when any function scores 6 or more.
