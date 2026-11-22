import type { CameraRegion, SeatState } from '../../api/types';

/** Export only public geometry and codes; the Python source stays local. JSON is valid YAML. */
export function buildVisionConfig(cameraCode: string, seats: SeatState[], regions: CameraRegion[]) {
  const byId = new Map(seats.map((s) => [s.seatId, s.seatCode]));
  return {
    camera_id: cameraCode,
    source: 'REPLACE_WITH_LOCAL_VIDEO_OR_RTSP_SOURCE',
    process_fps: 5,
    frame_width: 960,
    seats: regions.map((r) => {
      const code = byId.get(r.seatId);
      if (!code) throw new Error('Không tìm thấy mã ghế của vùng quan sát');
      return { seat_id: code, polygon: r.polygon };
    }),
  };
}
