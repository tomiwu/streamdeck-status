#!/usr/bin/env bash
# Run every local check in the same order as CI. Stop at the first failure.
set -euo pipefail

cd "$(dirname "$0")/.."

step() {
  printf '\n==> %s\n' "$1"
}

step "format"
npm run --silent format

step "lint"
npm run --silent lint

step "typecheck"
npm run --silent typecheck

step "test + coverage"
npm run --silent test:coverage

step "crap"
npm run --silent crap

printf '\nprecommit: all checks passed\n'
