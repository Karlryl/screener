#!/usr/bin/env bash
# The one entry point for all tests, whatever language the program uses. The gate runs this file.
# Every command added here must fail when no test ran or a test was skipped.
# PYTHON names another interpreter, GATE_TEST_FOLDER another place for the folders the tests create.
set -euo pipefail
cd "$(dirname "$0")"

"${PYTHON:-python3}" -B gate/run_tests.py gate
