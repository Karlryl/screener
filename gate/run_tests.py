"""Run the Python tests of one folder: python3 gate/run_tests.py FOLDER
Green only if at least one test ran and none failed or was skipped. Python alone calls "all skipped" a success."""
import sys
import unittest

result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.discover(sys.argv[1], "test_*.py"))
if result.skipped:
    print("gate: a skipped test has tested nothing, so it counts as failed")
if not result.testsRun:
    print("gate: no test ran")
sys.exit(0 if result.testsRun and not result.skipped and result.wasSuccessful() else 1)
