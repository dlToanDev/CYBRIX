import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, Eye, EyeOff, RefreshCw, UserRoundCheck } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Customer } from '../../api/types';
import { Dialog } from '../../components/Dialog';

type Credentials = { username: string; password: string };
type Receipt = Credentials & { displayName: string };
type CreateInput = { displayName: string; phone?: string; citizenId?: string; account?: Credentials };

export function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function credentialError(value: Credentials): string | null {
  if (!/^[a-z0-9_.]{3,32}$/.test(value.username.trim().toLowerCase()))
    return 'Tên đăng nhập cần 3–32 ký tự: chữ thường, số, dấu chấm hoặc gạch dưới';
  if (value.password.length < 10 || value.password.length > 128) return 'Mật khẩu cần 10–128 ký tự';
  if (value.password.toLowerCase().includes(value.username.trim().toLowerCase()))
    return 'Mật khẩu không được chứa tên đăng nhập';
  return null;
}

function AccountFields({ value, onChange }: { value: Credentials; onChange: (value: Credentials) => void }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-4 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-center gap-2 text-xs font-medium">
        <UserRoundCheck className="h-4 w-4 text-brand" />
        Tài khoản hội viên · chỉ xem dữ liệu của mình
      </div>
      <div>
        <label htmlFor={`${id}-username`} className="label">
          Tên đăng nhập khách
        </label>
        <input
          id={`${id}-username`}
          className="input"
          autoComplete="off"
          maxLength={32}
          placeholder="Ví dụ: khach_001"
          value={value.username}
          onChange={(e) => onChange({ ...value, username: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor={`${id}-password`} className="label">
          Mật khẩu ban đầu
        </label>
        <div className="relative">
          <input
            id={`${id}-password`}
            type={visible ? 'text' : 'password'}
            className="input !pr-11 font-mono"
            autoComplete="new-password"
            maxLength={128}
            value={value.password}
            onChange={(e) => onChange({ ...value, password: e.target.value })}
          />
          <button
            type="button"
            aria-label={visible ? 'Ẩn mật khẩu cấp cho khách' : 'Hiện mật khẩu cấp cho khách'}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400"
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="workspace-muted text-xs">10–128 ký tự, không chứa tên đăng nhập.</span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand"
            onClick={() => onChange({ ...value, password: generatePassword() })}
          >
            <RefreshCw className="h-3 w-3" />
            Sinh mật khẩu khác
          </button>
        </div>
      </div>
    </div>
  );
}

export function Handover({
  receipt,
  onClose,
  reset = false,
  locked = false,
}: {
  receipt: Receipt;
  onClose: () => void;
  reset?: boolean;
  locked?: boolean;
}) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `CyberGuard — ${receipt.displayName}\nĐăng nhập: ${window.location.origin}/login\nTên đăng nhập: ${receipt.username}\nMật khẩu: ${receipt.password}`,
      );
      setMessage('Đã sao chép thông tin để bàn giao cho khách.');
    } catch {
      setMessage('Không sao chép tự động được. Bạn có thể chọn và sao chép thông tin bên dưới.');
    }
  }
  return (
    <Dialog title={reset ? 'Bàn giao mật khẩu mới' : 'Bàn giao tài khoản khách'} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-semibold">
              {reset ? 'Đã đặt lại mật khẩu cho' : 'Đã cấp tài khoản cho'} {receipt.displayName}
            </p>
            <p className="workspace-muted mt-1 text-xs leading-relaxed">
              {locked
                ? 'Tài khoản vẫn đang khóa. Cần mở khóa trước khi khách đăng nhập bằng mật khẩu mới.'
                : reset
                  ? 'Các phiên đăng nhập cũ đã kết thúc. Giao mật khẩu mới này cho khách để đăng nhập lại.'
                  : 'Giao tên đăng nhập và mật khẩu này cho khách. Khách có thể đổi mật khẩu sau khi đăng nhập.'}
            </p>
          </div>
        </div>
        <dl className="space-y-4 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-4">
          <div>
            <dt className="label">Tên đăng nhập</dt>
            <dd className="select-text font-mono text-sm" data-testid="issued-username">
              {receipt.username}
            </dd>
          </div>
          <div>
            <dt className="label">{reset ? 'Mật khẩu mới' : 'Mật khẩu ban đầu'}</dt>
            <dd className="select-text break-all font-mono text-sm" data-testid="issued-password">
              {receipt.password}
            </dd>
          </div>
        </dl>
        <p className="workspace-muted text-xs leading-relaxed">
          Mật khẩu chỉ hiển thị trong lần cấp này; không thể xem lại sau khi đóng.
        </p>
        {message && (
          <p role="status" className="text-xs text-success">
            {message}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--line)] pt-4">
          <button type="button" className="btn-secondary" onClick={() => void copy()}>
            <Copy className="h-4 w-4" />
            Sao chép thông tin
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Đã bàn giao
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function CreateCustomerDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [displayName, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [withAccount, setWithAccount] = useState(true);
  const [credentials, setCredentials] = useState<Credentials>(() => ({
    username: '',
    password: generatePassword(),
  }));
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');
  const mut = useMutation({
    gcTime: 0,
    mutationFn: (input: CreateInput) => apiFetch<Customer>('/customers', { method: 'POST', json: input }),
    onSuccess: (customer, input) => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
      if (input.account) {
        setReceipt({
          displayName: customer.displayName,
          username: customer.account?.username ?? input.account.username,
          password: input.account.password,
        });
        setCredentials({ username: '', password: '' });
      } else onClose();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Tạo khách thất bại'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return setError('Vui lòng nhập tên khách');
    if (phone.trim() && !/^\+?[0-9 ]{8,15}$/.test(phone.trim()))
      return setError('Số điện thoại không hợp lệ');
    if (citizenId.trim() && !/^[0-9]{12}$/.test(citizenId.trim()))
      return setError('CCCD phải gồm đúng 12 chữ số');
    if (withAccount && !citizenId.trim()) return setError('Cần nhập CCCD trước khi cấp tài khoản khách');
    const invalid = withAccount ? credentialError(credentials) : null;
    if (invalid) return setError(invalid);
    setError('');
    mut.mutate({
      displayName: displayName.trim(),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(citizenId.trim() ? { citizenId: citizenId.trim() } : {}),
      ...(withAccount
        ? { account: { username: credentials.username.trim().toLowerCase(), password: credentials.password } }
        : {}),
    });
  }
  if (receipt) return <Handover receipt={receipt} onClose={onClose} />;
  return (
    <Dialog
      title="Thêm khách hàng"
      onClose={() => {
        if (!mut.isPending) onClose();
      }}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        <fieldset disabled={mut.isPending} className="space-y-4">
          <div>
            <label htmlFor="c-name" className="label">
              Tên khách
            </label>
            <input
              id="c-name"
              className="input"
              placeholder="Họ và tên hoặc nickname"
              maxLength={80}
              value={displayName}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="c-phone" className="label">
              Số điện thoại (tùy chọn)
            </label>
            <input
              id="c-phone"
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="c-citizen-id" className="label">
              {withAccount ? 'CCCD (bắt buộc)' : 'CCCD (tùy chọn)'}
            </label>
            <input
              id="c-citizen-id"
              className="input font-mono"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required={withAccount}
              maxLength={12}
              placeholder="Nhập 12 chữ số"
              value={citizenId}
              onChange={(e) => setCitizenId(e.target.value)}
            />
            <p className="workspace-muted mt-1.5 text-xs">Danh sách khách sẽ chỉ hiện 4 số cuối.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={withAccount}
              onChange={(e) => setWithAccount(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Tạo tài khoản chơi cho khách
          </label>
          {withAccount ? (
            <AccountFields value={credentials} onChange={setCredentials} />
          ) : (
            <p className="workspace-muted text-xs">
              Chỉ tạo hồ sơ và ví cho khách vãng lai. Bạn có thể cấp tài khoản sau.
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-4">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-primary">
              {mut.isPending ? 'Đang tạo…' : withAccount ? 'Tạo và cấp tài khoản' : 'Tạo'}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

export function GrantAccountDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const qc = useQueryClient();
  const [credentials, setCredentials] = useState<Credentials>(() => ({
    username: '',
    password: generatePassword(),
  }));
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const needsIdentity = !customer.citizenIdMasked;
  const mut = useMutation({
    gcTime: 0,
    mutationFn: (input: Credentials & { citizenId?: string }) =>
      apiFetch<Customer>(`/customers/${customer.id}/account`, { method: 'POST', json: input }),
    onSuccess: (updated, input) => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
      setReceipt({
        displayName: updated.displayName,
        username: updated.account?.username ?? input.username,
        password: input.password,
      });
      setCredentials({ username: '', password: '' });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Không cấp được tài khoản'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (needsIdentity && !/^[0-9]{12}$/.test(citizenId.trim()))
      return setError('Cần nhập CCCD đúng 12 chữ số trước khi cấp tài khoản khách');
    const invalid = credentialError(credentials);
    if (invalid) return setError(invalid);
    setError('');
    mut.mutate({
      username: credentials.username.trim().toLowerCase(),
      password: credentials.password,
      ...(needsIdentity ? { citizenId: citizenId.trim() } : {}),
    });
  }
  if (receipt) return <Handover receipt={receipt} onClose={onClose} />;
  return (
    <Dialog
      title="Cấp tài khoản khách"
      onClose={() => {
        if (!mut.isPending) onClose();
      }}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="workspace-muted text-sm">
          Cấp tài khoản đăng nhập cho <strong className="text-[var(--ink)]">{customer.displayName}</strong>.
          Hồ sơ và số dư ví hiện có được giữ nguyên.
        </p>
        {error && (
          <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <fieldset disabled={mut.isPending} className="space-y-4">
          {needsIdentity ? (
            <div>
              <label htmlFor="grant-citizen-id" className="label">
                CCCD (bắt buộc)
              </label>
              <input
                id="grant-citizen-id"
                className="input font-mono"
                type="text"
                inputMode="numeric"
                required
                autoComplete="off"
                maxLength={12}
                placeholder="Nhập 12 chữ số"
                value={citizenId}
                onChange={(e) => setCitizenId(e.target.value)}
              />
            </div>
          ) : (
            <p className="workspace-muted text-xs">
              CCCD đã lưu: <span className="font-mono">{customer.citizenIdMasked}</span>
            </p>
          )}
          <AccountFields value={credentials} onChange={setCredentials} />
          <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-4">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-primary">
              {mut.isPending ? 'Đang cấp…' : 'Cấp tài khoản'}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
