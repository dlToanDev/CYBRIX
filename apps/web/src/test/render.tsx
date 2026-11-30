import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext, type AuthState, type CurrentUser } from '../auth/AuthProvider';

export const ADMIN_USER: CurrentUser = {
  id: 'u-admin',
  username: 'admin',
  role: 'ADMIN',
  permissions: [
    'users.read', 'users.manage', 'roles.manage', 'stations.read', 'sessions.read', 'customers.read',
    'pricing.read', 'pricing.manage', 'zones.read', 'zones.manage', 'stations.manage', 'stations.maintenance', 'sessions.operate', 'customers.manage', 'wallet.topup', 'payments.confirm', 'events.read', 'analytics.read', 'cameras.manage', 'automation.read',
    'alerts.security.manage', 'alerts.operational.manage', 'payments.settings.manage', 'chat.manage', 'menu.manage', 'orders.manage',
  ],
};
export const STAFF_USER: CurrentUser = {
  id: 'u-staff',
  username: 'staff1',
  role: 'STAFF',
  permissions: ['zones.read', 'stations.read', 'stations.maintenance', 'sessions.read', 'sessions.operate', 'customers.read', 'customers.manage', 'pricing.read', 'wallet.topup', 'payments.confirm', 'transactions.read.any', 'self.read', 'alerts.operational.manage', 'chat.manage', 'menu.manage', 'orders.manage'],
};

export function renderWithProviders(ui: ReactElement, opts: { user?: CurrentUser | null; route?: string; auth?: Partial<AuthState> } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = opts.user === undefined ? ADMIN_USER : opts.user;
  const auth: AuthState = {
    user,
    status: user ? 'authenticated' : 'anonymous',
    can: (code: string) => !!user?.permissions.includes(code),
    login: async () => undefined,
    logout: async () => undefined,
    ...opts.auth,
  };
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[opts.route ?? '/']}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

/** Stub fetch theo bảng route → response; ghi lại các lần gọi. */
export function stubFetch(routes: Record<string, (init?: RequestInit) => { status: number; body?: unknown }>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const key = `${(init?.method ?? 'GET').toUpperCase()} ${url.split('?')[0]}`;
    const handler = routes[key];
    if (!handler) return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: key, requestId: 'r' } }), { status: 404 });
    const { status, body } = handler(init);
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return { fn, calls };
}
