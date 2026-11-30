import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { ChatPanel } from './ChatPanel';
import { ChatPage } from './ChatPage';

const c = {
  sessionId: 's1',
  stationCode: 'PC-08',
  customerName: 'Khách An',
  status: 'ACTIVE',
  online: true,
  canSend: true,
  startedAt: '2026-11-24T00:00:00Z',
};
const m = {
  id: 'm1',
  sequence: '1',
  content: '<img src=x onerror=alert(1)>',
  senderName: 'Khách An',
  senderKind: 'CUSTOMER',
  mine: false,
  createdAt: '2026-11-24T00:00:00Z',
};

it('quick suggestions prepare a draft without sending; Shift+Enter preserves a newline and Enter sends once', async () => {
  let posted = false;
  const sent = { ...m, id: 'reply1', mine: true, content: 'Máy của em đang bị lag.\nNhờ quầy hỗ trợ.' };
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: posted ? [sent] : [], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/messages': () => {
      posted = true;
      return { status: 201, body: sent };
    },
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" />, {
    user: { id: 'u-customer', username: 'an', role: 'CUSTOMER', permissions: ['self.read'] },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Máy bị lag' }));
  const input = screen.getByLabelText('Nội dung tin nhắn');
  expect(input).toHaveValue('Máy của em đang bị lag.');
  expect(input).toHaveFocus();
  expect(calls.filter((r) => r.init?.method === 'POST' && r.url.endsWith('/messages'))).toHaveLength(0);
  await userEvent.keyboard('{Shift>}{Enter}{/Shift}Nhờ quầy hỗ trợ.');
  expect(input).toHaveValue(sent.content);
  await userEvent.keyboard('{Enter}');
  await waitFor(() =>
    expect(calls.filter((r) => r.init?.method === 'POST' && r.url.endsWith('/messages'))).toHaveLength(1),
  );
  const send = calls.find((r) => r.init?.method === 'POST' && r.url.endsWith('/messages'))!;
  expect(JSON.parse(String(send.init?.body)).content).toBe(sent.content);
  expect(await screen.findByText('Đã gửi')).toBeVisible();
  expect(screen.queryByText('Đã đọc')).toBeNull();
});

it('does not send while an IME composition is being confirmed', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [], hasMore: false },
    }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" />, { user: STAFF_USER });
  const input = await screen.findByLabelText('Nội dung tin nhắn');
  fireEvent.change(input, { target: { value: 'Đang nhập tiếng Việt' } });
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  expect(calls.some((r) => r.init?.method === 'POST')).toBe(false);
  expect(input).toHaveValue('Đang nhập tiếng Việt');
});

it('renders message as plain text and marks only the last displayed message read', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [m], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" />, { user: STAFF_USER });
  expect(await screen.findByText(m.content)).toBeInTheDocument();
  expect(document.querySelector('img[src=x]')).toBeNull();
  await waitFor(() => expect(calls.some((x) => x.url.endsWith('/read'))).toBe(true));
  const read = calls.find((x) => x.url.endsWith('/read'))!;
  expect(JSON.parse(String(read.init?.body))).toEqual({ messageId: 'm1' });
});

it('does not mark messages read while the customer is viewing the menu tab', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [m], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" visible={false} />);
  expect(await screen.findByText(m.content)).toBeInTheDocument();
  expect(calls.some((x) => x.url.endsWith('/read'))).toBe(false);
});

it('network retry preserves client message id; author/machine identity never comes from the composer', async () => {
  let attempts = 0;
  let posted = false;
  const sent = { ...m, id: 'm2', content: 'Quầy hỗ trợ em nhé', mine: true, senderKind: 'STAFF' };
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: posted ? [sent] : [], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/messages': () => {
      attempts++;
      if (attempts === 1) return { status: 503, body: { error: { message: 'Mạng gián đoạn' } } };
      posted = true;
      return { status: 201, body: sent };
    },
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" />, { user: STAFF_USER });
  await userEvent.type(await screen.findByLabelText('Nội dung tin nhắn'), sent.content);
  await userEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
  expect(await screen.findByText('Mạng gián đoạn')).toBeInTheDocument();
  expect(screen.getByLabelText('Nội dung tin nhắn')).toHaveValue(sent.content);
  await userEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
  expect(await screen.findByText(sent.content)).toBeInTheDocument();
  const posts = calls.filter((x) => x.url.endsWith('/messages') && x.init?.method === 'POST');
  expect(posts).toHaveLength(2);
  const bodies = posts.map((x) => JSON.parse(String(x.init?.body)));
  expect(bodies[0]).toEqual(bodies[1]);
  expect(Object.keys(bodies[0]).sort()).toEqual(['clientMessageId', 'content']);
  expect(screen.getByLabelText('Nội dung tin nhắn')).toHaveValue('');
});

it('offline/ended conversation keeps history but disables composing and sending', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: {
        conversation: { ...c, status: 'ENDED', online: false, canSend: false },
        items: [m],
        hasMore: false,
      },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPanel sessionId="s1" />);
  expect(await screen.findByText(m.content)).toBeInTheDocument();
  expect(screen.getByLabelText('Nội dung tin nhắn')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Gửi tin nhắn' })).toBeDisabled();
  expect(calls.some((x) => x.url.endsWith('/messages') && x.init?.method === 'POST')).toBe(false);
});

it('loads older history using only the visible conversation cursor', async () => {
  const { fn, calls } = stubFetch({
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [m], hasMore: true },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  const original = fn.getMockImplementation()!;
  fn.mockImplementation(async (input, init) => {
    if (String(input).includes('before=m1'))
      return new Response(
        JSON.stringify({
          conversation: c,
          items: [{ ...m, id: 'm0', sequence: '0', content: 'Tin cũ hơn' }],
          hasMore: false,
        }),
        { status: 200 },
      );
    return original(input, init);
  });
  renderWithProviders(<ChatPanel sessionId="s1" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Xem tin cũ hơn' }));
  expect(await screen.findByText('Tin cũ hơn')).toBeInTheDocument();
  expect(
    fn.mock.calls.some(([input]) => String(input).includes('sessions/s1/messages?limit=50&before=m1')),
  ).toBe(true);
  expect(calls.every((x) => x.url.includes('/s1/'))).toBe(true);
});

it('inbox identifies customer, machine and unread count', async () => {
  stubFetch({
    'GET /api/v1/chat/conversations': () => ({
      status: 200,
      body: { items: [{ ...c, latestMessage: m, unreadCount: 2 }], total: 1 },
    }),
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [m], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  renderWithProviders(<ChatPage />, { user: STAFF_USER });
  expect(await screen.findByLabelText('2 tin chưa đọc')).toBeInTheDocument();
  expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('PC-08');
  expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Khách An');
});

it('does not mark a conversation read while the mobile inbox is open, then marks it after selecting the thread', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const { calls } = stubFetch({
    'GET /api/v1/chat/conversations': () => ({
      status: 200,
      body: { items: [{ ...c, latestMessage: m, unreadCount: 1 }], total: 1 },
    }),
    'GET /api/v1/chat/sessions/s1/messages': () => ({
      status: 200,
      body: { conversation: c, items: [m], hasMore: false },
    }),
    'POST /api/v1/chat/sessions/s1/read': () => ({ status: 200, body: {} }),
  });
  const view = renderWithProviders(<ChatPage />, { user: STAFF_USER, route: '/chat' });
  try {
    await screen.findByRole('button', { pressed: true });
    await waitFor(() => expect(calls.some((r) => r.url.includes('/sessions/s1/messages'))).toBe(true));
    expect(calls.some((r) => r.url.endsWith('/read'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { pressed: true }));
    await waitFor(() => expect(calls.some((r) => r.url.endsWith('/read'))).toBe(true));
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});
