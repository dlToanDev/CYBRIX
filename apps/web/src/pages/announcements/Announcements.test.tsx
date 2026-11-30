import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { AnnouncementPopup } from './AnnouncementPopup';
import { AnnouncementsPage } from './AnnouncementsPage';
import { announcementStatus, scheduleInput, scheduleIso, type Announcement } from './types';

const customer = { id: 'c1', username: 'customer01', role: 'CUSTOMER', permissions: ['self.read'] };
const item: Announcement = {
  id: 'n1',
  title: 'Ưu đãi hôm nay',
  content: '<img src=x onerror=alert(1)> Tặng 20%',
  enabled: true,
  startsAt: null,
  endsAt: null,
  version: 0,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-26T00:00:00Z',
};

it('shows safe plain text, stays through polling/Escape, closes only on X and advances to the next notice', async () => {
  let active = [item, { ...item, id: 'n2', title: 'Ưu đãi tiếp theo' }];
  const { calls } = stubFetch({
    'GET /api/v1/announcements/active': () => ({ status: 200, body: active }),
    'POST /api/v1/announcements/n1/dismiss': () => {
      active = active.slice(1);
      return { status: 200, body: { dismissed: true } };
    },
    'POST /api/v1/announcements/n2/dismiss': () => {
      active = [];
      return { status: 200, body: { dismissed: true } };
    },
  });
  vi.useFakeTimers();
  const view = renderWithProviders(<AnnouncementPopup />, { user: customer });
  try {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByRole('dialog', { name: item.title })).toHaveTextContent(item.content);
    expect(document.querySelector('img[src=x]')).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(screen.getByRole('dialog', { name: item.title })).toBeInTheDocument();
    expect(calls.filter((c) => c.url.endsWith('/active')).length).toBeGreaterThanOrEqual(4);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo ưu đãi' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByRole('dialog', { name: 'Ưu đãi tiếp theo' })).toBeInTheDocument();
    const request = calls.find((c) => c.url.endsWith('/n1/dismiss'))!;
    expect(JSON.parse(String(request.init?.body))).toEqual({ version: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo ưu đãi' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it('keeps the popup visible when closing fails and allows retry', async () => {
  let attempts = 0;
  stubFetch({
    'GET /api/v1/announcements/active': () => ({ status: 200, body: attempts > 1 ? [] : [item] }),
    'POST /api/v1/announcements/n1/dismiss': () => ({ status: ++attempts === 1 ? 503 : 200, body: {} }),
  });
  renderWithProviders(<AnnouncementPopup />, { user: customer });
  await userEvent.click(await screen.findByRole('button', { name: 'Đóng thông báo ưu đãi' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Bấm X để thử lại');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Đóng thông báo ưu đãi' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it.each([null, STAFF_USER])('does not fetch or show customer promotions for user %j', (user) => {
  const { calls } = stubFetch({});
  renderWithProviders(<AnnouncementPopup />, { user });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls).toHaveLength(0);
});

it('creates an enabled scheduled notice in Vietnamese time and toggles it off', async () => {
  let saved: Announcement | undefined;
  const { calls } = stubFetch({
    'GET /api/v1/announcements': () => ({ status: 200, body: saved ? [saved] : [] }),
    'POST /api/v1/announcements': (init) => {
      saved = { ...item, ...JSON.parse(String(init?.body)) };
      return { status: 201, body: saved };
    },
    'PATCH /api/v1/announcements/n1/enabled': () => {
      saved = { ...saved!, enabled: false, version: 1 };
      return { status: 200, body: saved };
    },
  });
  renderWithProviders(<AnnouncementsPage />, { user: STAFF_USER });
  await userEvent.click(screen.getByRole('button', { name: 'Tạo thông báo' }));
  await userEvent.type(screen.getByLabelText('Tiêu đề'), 'Khuyến mãi cuối tuần');
  await userEvent.type(screen.getByLabelText('Nội dung ưu đãi'), 'Nạp 100k tặng 20k');
  // datetime-local is assigned as a whole, as native pickers do.
  fireEvent.change(screen.getByLabelText('Bắt đầu (giờ Việt Nam)'), {
    target: { value: '2026-11-27T10:00' },
  });
  fireEvent.change(screen.getByLabelText('Kết thúc (giờ Việt Nam)'), {
    target: { value: '2026-11-27T09:00' },
  });
  expect(screen.getByRole('button', { name: 'Lưu thông báo' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Kết thúc (giờ Việt Nam)'), {
    target: { value: '2026-11-28T22:00' },
  });
  await userEvent.click(screen.getByLabelText('Bật thông báo theo lịch này'));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông báo' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(saved).toMatchObject({
    title: 'Khuyến mãi cuối tuần',
    content: 'Nạp 100k tặng 20k',
    enabled: true,
    startsAt: '2026-11-27T03:00:00.000Z',
    endsAt: '2026-11-28T15:00:00.000Z',
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Tắt Khuyến mãi cuối tuần' }));
  expect(await screen.findByText('Đã tắt')).toBeInTheDocument();
  expect(JSON.parse(String(calls.find((c) => c.url.endsWith('/enabled'))?.init?.body))).toEqual({
    enabled: false,
    version: 0,
  });
});

it('handles schedule boundaries and converts dates independently of the browser timezone', () => {
  const timed = { ...item, startsAt: '2026-11-27T03:00:00Z', endsAt: '2026-11-28T15:00:00Z' };
  expect(announcementStatus(timed, Date.parse(timed.startsAt) - 1)).toBe('Đã lên lịch');
  expect(announcementStatus(timed, Date.parse(timed.startsAt))).toBe('Đang hiển thị');
  expect(announcementStatus(timed, Date.parse(timed.endsAt))).toBe('Đã hết hạn');
  expect(scheduleInput(timed.startsAt)).toBe('2026-11-27T10:00');
  expect(scheduleIso('2026-11-27T10:00')).toBe('2026-11-27T03:00:00.000Z');
  expect(scheduleIso('')).toBeNull();
});
