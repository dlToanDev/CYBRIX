import { Errors } from '../../common/errors';
import type { SaveFloorLayoutDto } from './zones.dto';

/** Validate the entire room, including machines hidden by a display filter. */
export function validateFloorLayout(dto: SaveFloorLayoutDto, stationIds: string[]) {
  const ids = new Set<string>();
  const cells = new Set<string>();
  const members = new Set(stationIds);
  for (const p of dto.placements) {
    if (!members.has(p.stationId) || ids.has(p.stationId))
      throw Errors.unprocessable('INVALID_LAYOUT', 'Máy không thuộc khu hoặc xuất hiện nhiều lần');
    if (p.row >= dto.rows || p.column >= dto.columns)
      throw Errors.unprocessable('INVALID_LAYOUT', 'Vị trí máy nằm ngoài kích thước sơ đồ');
    const cell = `${p.row}:${p.column}`;
    if (cells.has(cell))
      throw Errors.unprocessable('INVALID_LAYOUT', 'Hai máy không thể chiếm cùng một vị trí');
    ids.add(p.stationId);
    cells.add(cell);
  }
  if (ids.size !== members.size)
    throw Errors.conflict('LAYOUT_CHANGED', 'Danh sách máy đã thay đổi. Hãy tải lại sơ đồ trước khi lưu');
}
