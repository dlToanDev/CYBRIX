import { Copy, Monitor } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { clientStationPath } from '../client/station-binding';

export function ClientSetupButton({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const url = new URL(clientStationPath(code), window.location.origin).href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <>
      <button
        type="button"
        className="btn-secondary whitespace-nowrap text-xs"
        aria-label={`Thiết lập màn hình ${code}`}
        onClick={() => setOpen(true)}
      >
        <Monitor className="h-4 w-4" />
        Màn hình khách
      </button>
      {open && (
        <Dialog title={`Thiết lập màn hình ${code}`} onClose={() => setOpen(false)}>
          <p className="workspace-muted mb-5">
            Mở liên kết này trên máy {code} và lưu làm trang bắt đầu. Khách chỉ cần đăng nhập; mã máy sẽ được
            nhớ cho lần sau.
          </p>
          <label className="label" htmlFor={`client-link-${code}`}>
            Liên kết cho máy {code}
          </label>
          <input
            id={`client-link-${code}`}
            className="input font-mono text-sm"
            value={url}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          <button type="button" className="btn-primary mt-4" onClick={() => void copy()}>
            <Copy className="h-4 w-4" />
            {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
          </button>
          {error && (
            <p role="status" className="workspace-muted mt-3 text-sm">
              Chọn liên kết bên trên để sao chép thủ công.
            </p>
          )}
          <p className="workspace-muted mt-5 border-t border-[var(--line)] pt-4 text-xs">
            Dùng trình duyệt dành cho khách để giữ phiên đăng nhập quầy riêng biệt.
          </p>
        </Dialog>
      )}
    </>
  );
}
