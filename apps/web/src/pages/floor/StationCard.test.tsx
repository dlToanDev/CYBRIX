import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { StationCard } from './StationCard';
import type { FloorStation } from '../../api/types';

const base: FloorStation = {
  id: 's8', code: 'PC-08', name: 'Máy 08', maintenanceStatus: 'NORMAL',
  session: { id: 'g1', status: 'ACTIVE', startedAt: '2026-11-22T03:00:00Z', customerId: null, customerName: 'Khách demo 01', priceSnapshotVnd: 10000, elapsedSeconds: 600 },
  seat: { id: 'se8', code: 'S-08', occupancy: 'UNKNOWN', confidence: null, lastObservedAt: null, source: null },
};

describe('StationCard', () => {
  it('hiển thị "Phiên: Đang chơi" và "Ghế: Chưa rõ" là hai phần tử riêng, có text (không chỉ màu)', () => {
    renderWithProviders(<StationCard station={base} onSelect={() => undefined} />);
    const session = screen.getByText('Phiên: Đang chơi');
    const seat = screen.getByText('Ghế: Chưa rõ');
    expect(session).not.toBe(seat);
    expect(session.contains(seat)).toBe(false);
    expect(screen.getByRole('button', { name: /PC-08/ })).toBeInTheDocument();
  });

  it('máy rảnh: "Phiên: Trống"; bảo trì: "Bảo trì"; ghế có người: "Ghế: Có người"', () => {
    renderWithProviders(
      <>
        <StationCard station={{ ...base, id: 'a', code: 'PC-01', session: null }} onSelect={() => undefined} />
        <StationCard station={{ ...base, id: 'b', code: 'PC-02', session: null, maintenanceStatus: 'MAINTENANCE' }} onSelect={() => undefined} />
        <StationCard station={{ ...base, id: 'c', code: 'PC-03', seat: { ...base.seat!, occupancy: 'OCCUPIED', source: 'SIMULATED' } }} onSelect={() => undefined} />
      </>,
    );
    expect(screen.getByText('Phiên: Trống')).toBeInTheDocument();
    expect(screen.getByText('Phiên: Bảo trì')).toBeInTheDocument();
    expect(screen.getByText('Ghế: Có người')).toBeInTheDocument();
    expect(screen.getByText('DEMO')).toBeInTheDocument();
  });
});

it('shows empty-with-session as a suggestion without an automatic close action',()=>{
  renderWithProviders(<StationCard station={{...base,seat:{...base.seat!,occupancy:'EMPTY',hint:'SEAT_EMPTY_WITH_SESSION'}}} onSelect={()=>undefined}/>);
  expect(screen.getByText('Gợi ý kiểm tra: ghế trống nhưng có phiên')).toBeVisible();
  expect(screen.queryByRole('button',{name:/tự đóng/i})).not.toBeInTheDocument();
});
