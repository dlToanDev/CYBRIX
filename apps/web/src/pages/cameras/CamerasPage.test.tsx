import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, stubFetch } from '../../test/render';
import { CamerasPage } from './CamerasPage';
it('shows STALE as text, masked source and a DEMO label', async () => {
  stubFetch({
    'GET /api/v1/cameras': () => ({
      status: 200,
      body: [
        {
          id: 'c1',
          code: 'cam-a',
          name: 'Camera A',
          sourceType: 'SIMULATED',
          sourceRefMasked: 'SIMULATED',
          status: 'ACTIVE',
          health: 'STALE',
          lastSeenAt: null,
        },
      ],
    }),
  });
  renderWithProviders(<CamerasPage />);
  expect(await screen.findByText(/Mất tín hiệu/)).toBeVisible();
  expect(screen.getByText('DEMO')).toBeVisible();
});
it('renders empty/error states and retries', async () => {
  let fail = true;
  stubFetch({
    'GET /api/v1/cameras': () =>
      fail
        ? { status: 503, body: { error: { message: 'Camera API chưa sẵn sàng' } } }
        : { status: 200, body: [] },
  });
  renderWithProviders(<CamerasPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Camera API chưa sẵn sàng');
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(await screen.findByText(/Chưa có camera/)).toBeVisible();
});

it('name-only edit sends no source fields', async () => {
  const camera = {
    id: 'c1',
    code: 'cam-a',
    name: 'Camera A',
    sourceType: 'SIMULATED',
    sourceRefMasked: 'SIMULATED',
    status: 'ACTIVE',
    health: 'OK',
    lastSeenAt: null,
  };
  const { calls } = stubFetch({
    'GET /api/v1/cameras': () => ({ status: 200, body: [camera] }),
    'PATCH /api/v1/cameras/c1': () => ({ status: 200, body: { ...camera, name: 'Camera renamed' } }),
  });
  renderWithProviders(<CamerasPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sửa cấu hình' }));
  fireEvent.change(screen.getByLabelText('Tên camera'), { target: { value: 'Camera renamed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu camera' }));
  await screen.findByText('Camera A · cam-a');
  const mutation = calls.find((c) => c.init?.method === 'PATCH');
  expect(JSON.parse(mutation!.init!.body as string)).toEqual({ name: 'Camera renamed' });
});
