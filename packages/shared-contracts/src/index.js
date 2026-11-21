'use strict';
const enums = require('../enums.json');
const eventTypes = require('../event-types.json');
const permissions = require('../permissions.json');
const rules = require('../rules.json');
const seatObservationSchema = require('../schemas/seat-observation.schema.json');
const systemEventSchema = require('../schemas/system-event.schema.json');
const anomalyResultSchema = require('../schemas/anomaly-result.schema.json');

module.exports = { enums, eventTypes, permissions, rules, seatObservationSchema, systemEventSchema, anomalyResultSchema };
