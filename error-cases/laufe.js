'use strict';
/**
 * Runs one test file: node error-cases/laufe.js FILE
 * Green only if at least one test ran and every one passed; Node alone calls "no test" and "all skipped" a success.
 * The file is run directly, not by "node --test", because that counts an empty file as one passed test.
 */
const { spawnSync } = require('child_process');

const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; // otherwise a run started inside a test reports in another form
const r = spawnSync(process.execPath, ['--test-reporter=tap', process.argv[2] ?? ''], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 });
const zahl = (wort) => Number(r.stdout?.match(new RegExp(`^# ${wort} (\\d+)$`, 'm'))?.[1] ?? NaN);
process.stdout.write(r.stdout ?? '');
// skipped, cancelled and "todo" tests are counted in tests, but not in pass
const gut = Boolean(process.argv[2]) && r.status === 0 && zahl('tests') > 0 && zahl('pass') === zahl('tests');
if (!gut) console.log('no test ran, or one failed, was skipped or left for later');
process.exitCode = gut ? 0 : 1;
