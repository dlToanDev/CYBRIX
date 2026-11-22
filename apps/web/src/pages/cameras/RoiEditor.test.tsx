import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders, stubFetch } from '../../test/render';
import { RoiEditor } from './RoiEditor';
it('requires three points and saves normalized polygon for the selected seat', async () => {
  const { calls } = stubFetch({
    'PUT /api/v1/camera-seat-regions': () => ({
      status: 200,
      body: {
        id: 'region',
        cameraId: 'cam-id',
        seatId: 'seat-id',
        polygon: [
          [0.1, 0.1],
          [0.8, 0.1],
          [0.8, 0.9],
          [0.1, 0.9],
        ],
      },
    }),
  });
  renderWithProviders(
    <RoiEditor
      cameraId="cam-id"
      cameraCode="cam-a"
      seats={[{ seatId: 'seat-id', seatCode: 'S-08', stationId: null, occupancy: 'UNKNOWN' }]}
      regions={[]}
      onClose={() => undefined}
    />,
  );
  const save = screen.getByRole('button', { name: 'Lưu vùng ghế' });
  for (const [x, y] of [
    [0.1, 0.1],
    [0.8, 0.1],
  ]) {
    fireEvent.change(screen.getByLabelText('Tọa độ X'), { target: { value: x } });
    fireEvent.change(screen.getByLabelText('Tọa độ Y'), { target: { value: y } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm điểm' }));
  }
  expect(save).toBeDisabled();
  for (const [x, y] of [
    [0.8, 0.9],
    [0.1, 0.9],
  ]) {
    fireEvent.change(screen.getByLabelText('Tọa độ X'), { target: { value: x } });
    fireEvent.change(screen.getByLabelText('Tọa độ Y'), { target: { value: y } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm điểm' }));
  }
  fireEvent.click(save);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Đã lưu vùng ghế'));
  expect(JSON.parse(calls[0].init!.body as string)).toEqual({
    cameraId: 'cam-id',
    seatId: 'seat-id',
    polygon: [
      [0.1, 0.1],
      [0.8, 0.1],
      [0.8, 0.9],
      [0.1, 0.9],
    ],
  });
});
