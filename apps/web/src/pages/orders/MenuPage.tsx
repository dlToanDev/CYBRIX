import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Coffee, Pencil, Plus, Search, UtensilsCrossed, ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatVnd } from '../../lib/format';
import { CATEGORY_LABEL, type MenuCategory, type MenuItem } from './types';
import { MenuImage } from './MenuImage';
import { FoodBanner } from '../../components/ClubMedia';

export function MenuPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const menu = useQuery({
    queryKey: ['menu', 'manage', user?.id],
    queryFn: () => apiFetch<MenuItem[]>('/menu?includeInactive=true'),
    refetchInterval: 15_000,
  });
  const toggle = useMutation({
    mutationFn: (item: MenuItem) =>
      apiFetch(`/menu/${item.id}`, {
        method: 'PATCH',
        json: {
          code: item.code,
          name: item.name,
          description: item.description,
          category: item.category,
          priceVnd: item.priceVnd,
          available: !item.available,
          active: item.active,
          version: item.version,
        },
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['menu'] }),
    onError: () => void qc.invalidateQueries({ queryKey: ['menu'] }),
  });
  const visible = menu.data?.filter(
    (i) =>
      (!category || i.category === category) &&
      `${i.name} ${i.code}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')),
  );
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="workspace-eyebrow mb-2">Dịch vụ tại máy</p>
          <h1 className="workspace-heading">Menu đồ ăn & nước uống</h1>
          <p className="mt-2 text-xs text-slate-500">
            Quản lý món, giá bán và tình trạng phục vụ. Đổi giá không ảnh hưởng các đơn đã đặt.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/orders" className="btn-secondary">
            Xem đơn gọi món
          </Link>
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" />
            Thêm món
          </button>
        </div>
      </div>
      <FoodBanner compact />
      <div className="workspace-panel flex flex-wrap gap-3 p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            aria-label="Tìm món trong menu"
            className="input !pl-10"
            placeholder="Tên hoặc mã món…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Lọc danh mục menu"
          className="input !w-auto"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Tất cả danh mục</option>
          {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {toggle.isError && (
        <p role="alert" className="field-error">
          {toggle.error instanceof ApiError ? toggle.error.message : 'Cập nhật thất bại'}
        </p>
      )}
      {menu.isPending ? (
        <LoadingState />
      ) : menu.isError ? (
        <ErrorState error={menu.error} onRetry={() => void menu.refetch()} />
      ) : !visible?.length ? (
        <EmptyState message="Chưa có món phù hợp. Thêm món để bắt đầu phục vụ." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((i) => (
            <article
              key={i.id}
              aria-label={`Quản lý món ${i.name}`}
              className={`workspace-panel flex flex-col p-5 ${!i.active ? 'opacity-65' : ''}`}
            >
              <MenuImage src={i.imageUrl} name={i.name} category={i.category} className="mb-4" />
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  {i.category === 'DRINK' ? (
                    <Coffee className="h-4 w-4" />
                  ) : (
                    <UtensilsCrossed className="h-4 w-4" />
                  )}
                  {CATEGORY_LABEL[i.category]}
                </span>
                <span className="font-mono text-xs text-slate-500">{i.code}</span>
              </div>
              <h2 className="mt-3 font-semibold">{i.name}</h2>
              <p className="mt-1 flex-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-500">
                {i.description || 'Phục vụ tại máy'}
              </p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <strong className="text-xl tabular-nums">{formatVnd(i.priceVnd)}</strong>
                <span
                  className={`rounded-full px-2 py-1 text-xs font-semibold ${!i.active ? 'bg-slate-500/10 text-slate-500' : i.available ? 'bg-success/10 text-success' : 'bg-rose-500/10 text-rose-600'}`}
                >
                  {!i.active ? 'Ngừng kinh doanh' : i.available ? 'Đang bán' : 'Tạm hết món'}
                </span>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-[var(--line)] pt-3">
                <button
                  className="btn-secondary text-xs"
                  disabled={toggle.isPending}
                  onClick={() => setEditing(i)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa món
                </button>
                {i.active && (
                  <button
                    className="btn-secondary text-xs"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate(i)}
                  >
                    {i.available ? 'Báo hết món' : 'Mở bán lại'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <MenuDialog
          key={editing === 'new' ? 'new' : `${editing.id}-${editing.version}`}
          item={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function MenuDialog({ item, onClose }: { item?: MenuItem; onClose: () => void }) {
  const qc = useQueryClient();
  const [code, setCode] = useState(item?.code ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [category, setCategory] = useState<MenuCategory>(item?.category ?? 'FOOD');
  const [price, setPrice] = useState(String(item?.priceVnd ?? ''));
  const [available, setAvailable] = useState(item?.available ?? true);
  const [active, setActive] = useState(item?.active ?? true);
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [imageError, setImageError] = useState('');
  const [readingImage, setReadingImage] = useState(false);
  const imageReader = useRef<FileReader | null>(null);
  useEffect(() => () => imageReader.current?.abort(), []);
  const previewImage = image === undefined ? item?.imageUrl : image;
  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setImageError('Chọn ảnh JPG, PNG hoặc WebP, dung lượng tối đa 2 MB.');
      return;
    }
    setImageError('');
    setReadingImage(true);
    const reader = new FileReader();
    imageReader.current = reader;
    reader.onload = () => {
      setImage(String(reader.result));
      setReadingImage(false);
    };
    reader.onerror = () => {
      setImageError('Không đọc được ảnh, hãy chọn lại.');
      setReadingImage(false);
    };
    reader.readAsDataURL(file);
  }
  const save = useMutation({
    mutationFn: () =>
      apiFetch(item ? `/menu/${item.id}` : '/menu', {
        method: item ? 'PATCH' : 'POST',
        json: {
          code: code.trim(),
          name: name.trim(),
          description: description.trim(),
          category,
          priceVnd: Number(price),
          available,
          active,
          ...(image === undefined ? {} : { image }),
          ...(item ? { version: item.version } : {}),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['menu'] });
      onClose();
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!save.isPending && !readingImage && !imageError) save.mutate();
  }
  return (
    <Dialog
      title={item ? 'Sửa món' : 'Thêm món vào menu'}
      onClose={() => {
        if (!save.isPending) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={save.isPending} className="space-y-4">
          <div className="space-y-3">
            <p className="text-xs font-medium">Ảnh món</p>
            <MenuImage src={previewImage} name={name} category={category} />
            <div className="flex flex-wrap gap-2">
              <label
                className={`btn-secondary cursor-pointer text-xs ${readingImage ? 'pointer-events-none opacity-50' : ''}`}
              >
                <ImagePlus className="h-4 w-4" />
                {previewImage ? 'Thay ảnh' : 'Chọn ảnh'}
                <input
                  type="file"
                  aria-label="Ảnh món"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={readingImage}
                  onChange={chooseImage}
                />
              </label>
              {(previewImage || imageError) && (
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  disabled={readingImage}
                  onClick={() => {
                    setImage(null);
                    setImageError('');
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Gỡ ảnh
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              JPG, PNG hoặc WebP, tối đa 2 MB. Ảnh sẽ được lưu khi bấm Lưu món.
            </p>
            {readingImage && (
              <p role="status" className="text-xs text-slate-500">
                Đang đọc ảnh…
              </p>
            )}
            {imageError && (
              <p role="alert" className="field-error">
                {imageError}
              </p>
            )}
          </div>
          <label className="block text-xs font-medium">
            Mã món
            <input
              className="input mt-2 font-mono"
              aria-label="Mã món"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
              minLength={2}
              maxLength={16}
              pattern="[A-Z0-9-]{2,16}"
              placeholder="MI-XAO"
            />
          </label>
          <label className="block text-xs font-medium">
            Tên món
            <input
              className="input mt-2"
              aria-label="Tên món"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={100}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium">
              Danh mục
              <select
                className="input mt-2"
                aria-label="Danh mục"
                value={category}
                onChange={(e) => setCategory(e.target.value as MenuCategory)}
              >
                {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              Giá bán (VND)
              <input
                className="input mt-2"
                aria-label="Giá bán (VND)"
                type="number"
                min={1}
                max={1_000_000}
                step={1}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
          </div>
          <label className="block text-xs font-medium">
            Mô tả
            <textarea
              className="input mt-2"
              aria-label="Mô tả món"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
            Còn món để phục vụ
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Hiển thị trên menu khách
          </label>
          <p className="text-xs leading-relaxed text-slate-500">
            Bỏ hiển thị để ngừng kinh doanh. Đơn cũ vẫn giữ tên món và giá tại thời điểm khách đặt.
          </p>
        </fieldset>
        {save.isError && (
          <p role="alert" className="field-error">
            {save.error instanceof ApiError ? save.error.message : 'Không lưu được món'}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-3">
          <button type="button" className="btn-secondary" disabled={save.isPending} onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={save.isPending || readingImage || !!imageError}>
            {save.isPending ? 'Đang lưu…' : 'Lưu món'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
