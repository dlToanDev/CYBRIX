export const DEVICE_ID = 'esp32-iot-demo';
export const CAMERA_CODE = 'cam-iot-demo';
export const SEATS = ['S-08', 'S-09'];
export const RULES = Object.freeze({
  occupiedCm: 70,
  emptyCm: 100,
  stableSamples: 3,
  sensorStaleMs: 5000,
  heartbeatMs: 5000,
});

export class SensorEngine {
  constructor({ now = Date.now } = {}) {
    this.now = now;
    this.seen = new Map();
    this.seats = new Map(
      SEATS.map((code) => [
        code,
        {
          code,
          occupancy: 'UNKNOWN',
          distanceCm: null,
          lastSeenAt: null,
          stateSince: now(),
          pending: null,
          samples: 0,
        },
      ]),
    );
  }
  ingest(reading) {
    const keys = ['device_id', 'reading_id', 'seat_id', 'distance_cm'];
    if (
      !reading ||
      typeof reading !== 'object' ||
      Array.isArray(reading) ||
      Object.keys(reading).some((k) => !keys.includes(k)) ||
      keys.some((k) => !Object.hasOwn(reading, k)) ||
      reading.device_id !== DEVICE_ID ||
      !SEATS.includes(reading.seat_id) ||
      typeof reading.reading_id !== 'string' ||
      !/^[A-Za-z0-9_.:-]{1,128}$/.test(reading.reading_id) ||
      (reading.distance_cm !== null &&
        (typeof reading.distance_cm !== 'number' ||
          !Number.isFinite(reading.distance_cm) ||
          reading.distance_cm < 2 ||
          reading.distance_cm > 400))
    ) {
      throw new Error('INVALID_READING');
    }
    const fingerprint = JSON.stringify(keys.map((k) => reading[k]));
    if (this.seen.has(reading.reading_id)) {
      if (this.seen.get(reading.reading_id) !== fingerprint) throw new Error('READING_ID_REUSED');
      return { duplicate: true };
    }
    this.seen.set(reading.reading_id, fingerprint);
    this.expire();
    if (this.seen.size > 2000) this.seen.delete(this.seen.keys().next().value);
    const seat = this.seats.get(reading.seat_id),
      now = this.now();
    seat.lastSeenAt = now;
    seat.distanceCm = reading.distance_cm;
    if (reading.distance_cm === null) {
      this.setState(seat, 'UNKNOWN', now);
      seat.pending = null;
      seat.samples = 0;
    } else {
      const candidate =
        reading.distance_cm <= RULES.occupiedCm
          ? 'OCCUPIED'
          : reading.distance_cm >= RULES.emptyCm
            ? 'EMPTY'
            : null;
      if (!candidate || candidate === seat.occupancy) {
        seat.pending = null;
        seat.samples = 0;
      } else {
        seat.samples = seat.pending === candidate ? seat.samples + 1 : 1;
        seat.pending = candidate;
        if (seat.samples >= RULES.stableSamples) {
          this.setState(seat, candidate, now);
          seat.pending = null;
          seat.samples = 0;
        }
      }
    }
    return { duplicate: false };
  }
  setState(seat, state, now) {
    if (seat.occupancy !== state) {
      seat.occupancy = state;
      seat.stateSince = now;
    }
  }
  expire() {
    const now = this.now();
    for (const seat of this.seats.values())
      if (seat.lastSeenAt !== null && now - seat.lastSeenAt >= RULES.sensorStaleMs) {
        this.setState(seat, 'UNKNOWN', now);
        seat.pending = null;
        seat.samples = 0;
      }
  }
  snapshot() {
    this.expire();
    return [...this.seats.values()].map((s) => ({ ...s }));
  }
}

export function makeObservation(seat, observedAt, sequence, bootId) {
  return {
    schema_version: '1.0',
    event_id: `iot-${bootId}-${seat.code}-${sequence}`,
    camera_id: CAMERA_CODE,
    seat_id: seat.code,
    occupancy: seat.occupancy,
    confidence: seat.occupancy === 'UNKNOWN' ? 0 : 1,
    observed_at: new Date(observedAt).toISOString(),
    source: 'SIMULATED',
  };
}
