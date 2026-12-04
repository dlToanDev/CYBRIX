import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import snapshot from '../../../public/analytics/experiment.json';
import { renderWithProviders, stubFetch } from '../../test/render';
import { AnalyticsExperimentsPage } from './AnalyticsExperimentsPage';

function renderExperiment() {
  stubFetch({ 'GET /analytics/experiment.json': () => ({ status: 200, body: snapshot }) });
  return renderWithProviders(<AnalyticsExperimentsPage />);
}

describe('AnalyticsExperimentsPage', () => {
  it('shows the synthetic source, evaluated metrics and correctly labeled confusion matrix', async () => {
    renderExperiment();
    expect(await screen.findByRole('heading', { name: 'Xu hướng sự kiện theo ngày' })).toBeVisible();
    expect(screen.getByText('Dữ liệu mô phỏng')).toBeVisible();
    expect(screen.getByText('95,83%')).toBeVisible();
    expect(screen.getByLabelText('Nhãn bình thường, dự đoán bình thường: 921')).toBeVisible();
    expect(screen.getByLabelText('Nhãn bất thường, dự đoán bất thường: 41')).toBeVisible();
    expect(screen.getByText(/Mô hình fit và đánh giá trên cùng tập dữ liệu/)).toBeVisible();
  });

  it('switches the daily chart to an accessible table with the measured values', async () => {
    renderExperiment();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Xem dạng bảng: Xu hướng sự kiện theo ngày' }),
    );
    const table = screen.getByRole('table', { name: 'Bảng Xu hướng sự kiện theo ngày' });
    expect(within(within(table).getByRole('row', { name: /2026-11-19/ })).getByText('209')).toBeVisible();
  });

  it('clicking an event bar filters EDA while keeping whole-dataset rule metrics intact', async () => {
    renderExperiment();
    await userEvent.click(await screen.findByRole('button', { name: 'Lọc loại AUTH_LOGIN_FAILED' }));
    expect(screen.getByLabelText('Loại sự kiện thực nghiệm')).toHaveValue('AUTH_LOGIN_FAILED');
    const stat = screen.getByText('Sự kiện trong bộ lọc').parentElement!;
    expect(within(stat).getByText('51')).toBeVisible();
    expect(screen.getByText('95,83%')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Toàn bộ mẫu' }));
    expect(within(stat).getByText('1.000')).toBeVisible();
  });

  it('runs a changed login threshold only on submit and can restore the shared baseline', async () => {
    renderExperiment();
    const slider = await screen.findByRole('slider', { name: /Số lần đăng nhập sai/ });
    fireEvent.change(slider, { target: { value: '8' } });
    expect(screen.getByText('Kết quả với ≥5 lần / 5 phút')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Chạy thử luật' }));
    expect(screen.getByText('Kết quả với ≥8 lần / 5 phút')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Ngưỡng gốc' }));
    expect(slider).toHaveValue('5');
    expect(screen.getByText('Kết quả với ≥5 lần / 5 phút')).toBeVisible();
  });

  it('handles empty EDA results and invalid date ranges without disguising them as measured zeros', async () => {
    renderExperiment();
    await screen.findByRole('heading', { name: 'Xu hướng sự kiện theo ngày' });
    fireEvent.change(screen.getByLabelText('Mức độ sự kiện'), { target: { value: 'HIGH' } });
    expect(await screen.findByText(/Không có log mô phỏng khớp bộ lọc/)).toBeVisible();
    expect(screen.getByText('95,83%')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Từ ngày thực nghiệm'), { target: { value: '2026-11-22' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Từ ngày phải nhỏ hơn hoặc bằng Đến ngày');
  });

  it('offers retry when the experiment file is unavailable', async () => {
    stubFetch({ 'GET /analytics/experiment.json': () => ({ status: 404 }) });
    renderWithProviders(<AnalyticsExperimentsPage />);
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  });
});
