#!/usr/bin/env bash
# The one entry point for all tests, whatever language the program uses. The gate runs this file.
# Every command added here must fail when it finds no tests (Python's unittest does since 3.12).
set -euo pipefail
cd "$(dirname "$0")"

python3 -m unittest discover -s gate -p 'test_*.py' -v
