import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
// Resolve contracts relative to this file so imports work from any cwd.
const contracts = new URL('../../../packages/shared-contracts/', import.meta.url);
export function loadContract(file) { return JSON.parse(readFileSync(new URL(file, contracts), 'utf8')); }
const ajv = new Ajv2020({ allErrors: true }); addFormats(ajv);
export const validateEvent = ajv.compile(loadContract('schemas/system-event.schema.json'));
export const validateSeat = ajv.compile(loadContract('schemas/seat-observation.schema.json'));
export const validateAnomaly = ajv.compile(loadContract('schemas/anomaly-result.schema.json'));
export const eventTypes = loadContract('event-types.json');
