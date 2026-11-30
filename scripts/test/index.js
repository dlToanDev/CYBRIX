// Supports the phase gate's exact `node --test scripts/test` invocation on Node 22.
import './lib/core.test.js';
import './collect-logs.test.js';
import './process-logs.test.js';
import './sync-seats.test.js';
import './detect-rules.test.js';
import './scheduler.test.js';
import './p1.test.js';
import './cli.test.js';

import '../iot/test/demo.test.js';
