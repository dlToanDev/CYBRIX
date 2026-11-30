import { Monitor, Search } from 'lucide-react';
import { useState } from 'react';

export interface ClientStation {
  code: string;
  name?: string;
  zoneName: string;
  available: boolean;
  maintenance?: boolean;
}

export function StationPicker({
  stations,
  onSelect,
}: {
  stations: ClientStation[];
  onSelect: (code: string) => void;
}) {
  const [search, setSearch] = useState('');
  const visible = stations.filter((station) =>
    `${station.code} ${station.zoneName}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')),
  );
  const zones = [...new Set(visible.map((station) => station.zoneName))];
  return (
    <section aria-label="Chọn máy đang ngồi" className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">Bạn đang ngồi máy nào?</h2>
        <p className="workspace-muted mt-2 text-sm">
          Chọn đúng số trên máy. Trình duyệt này sẽ nhớ cho những lần đăng nhập sau.
        </p>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-slate-400" />
        <input
          className="input !pl-12"
          aria-label="Tìm máy"
          placeholder="Tìm theo số máy hoặc khu…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="max-h-[440px] space-y-5 overflow-y-auto pr-1">
        {zones.map((zone) => (
          <div key={zone}>
            <h3 className="mb-3 text-sm font-semibold">{zone}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {visible
                .filter((station) => station.zoneName === zone)
                .map((station) => (
                  <button
                    key={station.code}
                    type="button"
                    disabled={!station.available}
                    aria-label={`Chọn máy ${station.code}`}
                    onClick={() => onSelect(station.code)}
                    className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-2 py-3 hover:border-sky-400 hover:bg-sky-400/10 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Monitor className="h-6 w-6 text-sky-300" />
                    <strong className="font-mono text-lg">{station.code}</strong>
                    <span className="text-xs text-slate-400">
                      {station.maintenance
                        ? 'Bảo trì'
                        : station.available
                          ? 'Có thể sử dụng'
                          : 'Đang có khách'}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        ))}
        {!visible.length && (
          <p className="workspace-muted py-6 text-center">Chưa có máy phù hợp. Nhờ quầy kiểm tra giúp bạn.</p>
        )}
      </div>
    </section>
  );
}
