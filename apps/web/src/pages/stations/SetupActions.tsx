import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Layers } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useStations, useZones } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { useToast } from '../../components/Toast';

export function SetupActions({ zoneId }: { zoneId?: string }) {
  const { can } = useAuth();
  const [dialog, setDialog] = useState<'zone' | 'bulk' | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {can('zones.manage') && (
        <button type="button" className="btn-secondary" onClick={() => setDialog('zone')}>
          <Building2 className="h-3.5 w-3.5" />
          Thêm phòng/khu
        </button>
      )}
      {can('stations.manage') && (
        <button type="button" className="btn-primary" onClick={() => setDialog('bulk')}>
          <Layers className="h-3.5 w-3.5" />
          Thêm hàng loạt máy
        </button>
      )}
      {dialog && <SetupDialog mode={dialog} initialZoneId={zoneId} onClose={() => setDialog(null)} />}
    </div>
  );
}

function SetupDialog({
  mode,
  initialZoneId,
  onClose,
}: {
  mode: 'zone' | 'bulk';
  initialZoneId?: string;
  onClose: () => void;
}) {
  const zones = useZones();
  const stations = useStations();
  const qc = useQueryClient();
  const toast = useToast();
  const [zoneId, setZoneId] = useState(initialZoneId ?? '');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('PC');
  const [customStart, setCustomStart] = useState<number | null>(null);
  const upperPrefix = prefix.trim().toUpperCase();
  const lastNumber = Math.max(
    0,
    ...(stations.data ?? [])
      .filter((s) => s.code.startsWith(`${upperPrefix}-`))
      .map((s) => s.code.slice(upperPrefix.length + 1))
      .filter((n) => /^\d+$/.test(n))
      .map(Number),
  );
  const startNumber = customStart ?? lastNumber + 1;
  const [count, setCount] = useState(10);
  const [error, setError] = useState('');
  const bulk = mode === 'bulk';
  const mut = useMutation({
    mutationFn: () =>
      apiFetch(bulk ? '/stations/bulk' : '/zones', {
        method: 'POST',
        json: bulk
          ? { zoneId, prefix: prefix.trim().toUpperCase(), startNumber, count }
          : { code: code.trim().toUpperCase(), name: name.trim() },
      }),
    onSuccess: async () => {
      await Promise.all(
        ['zones', 'stations', 'floor-plan', 'dashboard', 'seat-states'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
      );
      toast(
        'success',
        bulk
          ? `Đã tạo ${count} máy và ghế trong khu đã chọn`
          : 'Đã tạo phòng/khu. Bạn có thể thêm máy và đặt bảng giá cho khu mới.',
      );
      onClose();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Không lưu được cấu hình'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (bulk) {
      if (!zoneId) return setError('Vui lòng chọn phòng/khu');
      if (!/^[A-Z0-9][A-Z0-9-]{0,7}$/.test(prefix.trim().toUpperCase()))
        return setError('Tiền tố gồm 1–8 ký tự chữ, số hoặc dấu gạch ngang; bắt đầu bằng chữ hoặc số');
      if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > 100 ||
        !Number.isInteger(startNumber) ||
        startNumber < 1 ||
        startNumber > 9999
      )
        return setError('Số lượng từ 1–100, số bắt đầu từ 1–9999');
    } else {
      if (!/^[A-Z0-9-]{2,16}$/.test(code.trim().toUpperCase()))
        return setError('Mã khu gồm 2–16 ký tự chữ, số hoặc dấu gạch ngang');
      if (!name.trim()) return setError('Vui lòng nhập tên phòng/khu');
    }
    mut.mutate();
  }
  return (
    <Dialog
      title={bulk ? 'Thêm hàng loạt máy' : 'Thêm phòng/khu'}
      onClose={() => {
        if (!mut.isPending) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        {bulk ? (
          <>
            <div>
              <label className="label" htmlFor="setup-zone">
                Phòng/khu
              </label>
              <select
                id="setup-zone"
                className="input"
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                disabled={zones.isPending || zones.isError}
              >
                <option value="">Chọn phòng/khu</option>
                {zones.data?.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.code})
                  </option>
                ))}
              </select>
              {zones.isError && (
                <p role="alert" className="mt-2 text-sm text-rose-600">
                  Không tải được danh sách khu.{' '}
                  <button type="button" onClick={() => void zones.refetch()} className="underline">
                    Thử lại
                  </button>
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="setup-prefix">
                Tiền tố mã máy
              </label>
              <input
                id="setup-prefix"
                className="input uppercase"
                maxLength={8}
                value={prefix}
                onChange={(e) => {
                  setPrefix(e.target.value);
                  setCustomStart(null);
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="setup-start">
                  Số bắt đầu
                </label>
                <input
                  id="setup-start"
                  className="input"
                  type="number"
                  min={1}
                  max={9999}
                  value={startNumber}
                  onChange={(e) => setCustomStart(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="label" htmlFor="setup-count">
                  Số lượng máy
                </label>
                <input
                  id="setup-count"
                  className="input"
                  type="number"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
              </div>
            </div>
            {stations.isError && (
              <p role="alert" className="text-sm text-rose-600">
                Không tải được mã máy để tự đánh số.{' '}
                <button type="button" className="underline" onClick={() => void stations.refetch()}>
                  Thử lại
                </button>
              </p>
            )}
            <p className="rounded-lg bg-blue-50 p-3 text-xs leading-relaxed text-blue-800 dark:bg-blue-950/30 dark:text-blue-200">
              Dự kiến: {prefix.trim().toUpperCase()}-{String(startNumber).padStart(2, '0')} đến{' '}
              {prefix.trim().toUpperCase()}-{String(startNumber + count - 1).padStart(2, '0')}. Số bắt đầu tự
              tiếp nối mã máy hiện có. Mỗi máy được tạo kèm một ghế. Sau khi tạo, mở sơ đồ để bố trí vị trí.
            </p>
          </>
        ) : (
          <>
            <div>
              <label className="label" htmlFor="setup-code">
                Mã phòng/khu
              </label>
              <input
                id="setup-code"
                className="input uppercase"
                placeholder="Ví dụ: TANG-2"
                maxLength={16}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="setup-name">
                Tên phòng/khu
              </label>
              <input
                id="setup-name"
                className="input"
                placeholder="Ví dụ: Phòng VIP tầng 2"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Mỗi khu có sơ đồ và bảng giá riêng. Đặt giá tại mục Bảng giá trước khi mở phiên chơi trong khu
              mới.
            </p>
          </>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
          <button type="button" className="btn-secondary" disabled={mut.isPending} onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={
              mut.isPending ||
              (bulk && (zones.isPending || zones.isError || stations.isPending || stations.isError))
            }
          >
            {mut.isPending ? 'Đang tạo…' : bulk ? 'Tạo máy và ghế' : 'Tạo phòng/khu'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
