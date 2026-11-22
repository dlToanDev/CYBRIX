import { buildVisionConfig } from './vision-config';
it('exports camera and seat codes with the saved geometry without source credentials', () => {
  const polygon: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const result = buildVisionConfig(
    'cam-a',
    [{ seatId: 'uuid-seat', seatCode: 'S-08', stationId: null, occupancy: 'UNKNOWN' }],
    [{ id: 'uuid-roi', cameraId: 'uuid-camera', seatId: 'uuid-seat', polygon }],
  );
  expect(result).toMatchObject({ camera_id: 'cam-a', seats: [{ seat_id: 'S-08', polygon }] });
  expect(JSON.stringify(result)).not.toContain('uuid-');
  expect(result.source).toBe('REPLACE_WITH_LOCAL_VIDEO_OR_RTSP_SOURCE');
});
