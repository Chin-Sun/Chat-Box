#!/usr/bin/env bash
# Responsibility: the single app gate. Stages: format, guards, typecheck+build, tests.
# Exit 0 only when every stage ran and passed. No skip flags exist on purpose.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/apps/web"
stage() { echo; echo "== [$1] =="; shift; "$@" || { echo "STAGE FAILED: $*" >&2; exit 1; }; }

cd "$APP"
stage "1/4 format"       bun run format:check
stage "2/4 architecture" bash -c "node '$ROOT/scripts/gates/selftest.mjs' && node '$ROOT/scripts/gates/check-architecture.mjs' '$APP/src' && node '$ROOT/scripts/gates/check-file-lines.mjs' '$APP/src' '$APP/tests'"
stage "3/4 build"        bun run build
stage "4/4 tests"        bun run test
echo; echo "verify-app: all stages passed"
