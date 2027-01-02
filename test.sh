#!/usr/bin/env bash
# The one entry point for all tests, whatever language the program uses. The gate runs this file.
# Every command added here must fail when no test ran or a test was skipped.
# PYTHON and NODE name other interpreters, GATE_TEST_FOLDER another place for the folders the tests of the gate create.
set -euo pipefail
cd "$(dirname "$0")"

"${PYTHON:-python3}" -B gate/run_tests.py gate
"${NODE:-node}" error-cases/laufe.js error-cases/test.js
"${NODE:-node}" error-cases/laufe.js firma/test.js
