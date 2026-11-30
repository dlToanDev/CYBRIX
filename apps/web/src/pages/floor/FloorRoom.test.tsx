import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FloorZone } from '../../api/types';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { FloorRoom } from './FloorRoom';

const zone: FloorZone = {
  id: 'z',
  name: 'Phòng mới',
  code: 'NEW',
  layoutVersion: 7,
  floorLayout: {
    columns: 3,
    rows: 2,
    placements: [
      { stationId: 's1', row: 0, column: 0 },
      { stationId: 's2', row: 0, column: 2 },
    ],
  },
  stations: [
    { id: 's1', code: 'PC-01', name: 'Máy 1', maintenanceStatus: 'NORMAL', seat: null, session: null },
    { id: 's2', code: 'PC-02', name: 'Máy 2', maintenanceStatus: 'NORMAL', seat: null, session: null },
  ],
};
const props = { zone, visibleIds: new Set(['s1', 's2']), onSelect: vi.fn() };

it('click-to-move and save sends the whole room including the optimistic version', async () => {
  document.cookie = 'cg_csrf=t; path=/';
  const { calls } = stubFetch({
    'PUT /api/v1/zones/z/layout': () => ({ status: 200, body: { layoutVersion: 8 } }),
  });
  renderWithProviders(<FloorRoom {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bố trí NEW' }));
  await userEvent.click(screen.getByRole('button', { name: 'Hàng 1, cột 1: PC-01' }));
  await userEvent.click(screen.getByRole('button', { name: 'Hàng 2, cột 2: Ô trống' }));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu bố trí' }));
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(JSON.parse(calls[0].init!.body as string)).toEqual({
    columns: 3,
    rows: 2,
    version: 7,
    placements: [
      { stationId: 's1', row: 1, column: 1 },
      { stationId: 's2', row: 0, column: 2 },
    ],
  });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Lưu bố trí' })).toBeNull());
});

it('selecting an occupied cell swaps machines; cancel does not write to the API', async () => {
  const { calls } = stubFetch({});
  renderWithProviders(<FloorRoom {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bố trí NEW' }));
  const source = screen.getByRole('button', { name: 'Hàng 1, cột 1: PC-01' });
  const target = screen.getByRole('button', { name: 'Hàng 1, cột 3: PC-02' });
  await userEvent.click(source);
  await userEvent.click(target);
  expect(screen.getByRole('button', { name: 'Hàng 1, cột 3: PC-01' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hàng 1, cột 1: PC-02' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Hủy bố trí' }));
  expect(calls).toHaveLength(0);
});

it('keeps the draft and shows server conflict instead of claiming it saved', async () => {
  document.cookie = 'cg_csrf=t; path=/';
  stubFetch({
    'PUT /api/v1/zones/z/layout': () => ({
      status: 409,
      body: { error: { code: 'LAYOUT_CHANGED', message: 'Sơ đồ đã thay đổi', requestId: 'r' } },
    }),
  });
  renderWithProviders(<FloorRoom {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bố trí NEW' }));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu bố trí' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sơ đồ đã thay đổi');
  expect(screen.getByRole('button', { name: 'Lưu bố trí' })).toBeEnabled();
});

it('staff can view the layout but cannot edit it', () => {
  renderWithProviders(<FloorRoom {...props} />, { user: STAFF_USER });
  expect(screen.getByRole('button', { name: /PC-01/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Bố trí NEW' })).toBeNull();
});
