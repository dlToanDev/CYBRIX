import { Image, Maximize2, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { brandAssets } from './Brand';
import { Dialog } from './Dialog';

const media = {
  arena: {
    src: brandAssets.arena,
    title: 'Khám phá phòng máy CYBRIX',
    description: 'Toàn cảnh dãy máy và không gian chơi game CYBRIX.',
    note: 'Ảnh không gian gaming từ bộ ảnh CYBRIX.',
  },
  lounge: {
    src: brandAssets.lounge,
    title: 'Không gian phòng máy',
    description: 'Góc nhìn phòng máy với dãy ghế gaming và ánh sáng tím.',
    note: 'Ảnh không gian gaming từ bộ ảnh CYBRIX.',
  },
  menu: {
    src: brandAssets.menu,
    title: 'Đồ ăn & thức uống',
    description: 'Ấn phẩm menu đồ ăn và thức uống CYBRIX Gaming.',
    note: 'Ảnh giới thiệu. Món đang phục vụ và giá bán được cập nhật trong mục Gọi món.',
  },
  pricing: {
    src: brandAssets.pricing,
    title: 'Bảng giá CYBRIX',
    description: 'Ấn phẩm thiết kế bảng giá các khu máy CYBRIX.',
    note: 'Ấn phẩm tham khảo. Giá tính giờ thực tế theo bảng giá đang áp dụng của từng khu máy.',
  },
  offers: {
    src: brandAssets.offers,
    title: 'Ưu đãi hội viên',
    description: 'Ấn phẩm khuyến mãi nạp tài khoản CYBRIX Gaming.',
    note: 'Ấn phẩm tham khảo. Liên hệ quầy để xác nhận ưu đãi đang áp dụng và điều kiện nhận.',
  },
};
type MediaKey = keyof typeof media;

function MediaDialog({ item, onClose }: { item: MediaKey; onClose: () => void }) {
  const image = media[item];
  return (
    <Dialog title={image.title} onClose={onClose} wide>
      <img
        src={image.src}
        alt={image.description}
        className="mx-auto max-h-[72dvh] w-full rounded-xl bg-[#071426] object-contain"
        decoding="async"
      />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="workspace-muted max-w-3xl text-sm leading-6">{image.note}</p>
        <a href={image.src} target="_blank" rel="noreferrer" className="btn-secondary">
          <Maximize2 className="h-4 w-4" />
          Mở ảnh gốc
        </a>
      </div>
    </Dialog>
  );
}

export function ClubGallery() {
  const [selected, setSelected] = useState<MediaKey | null>(null);
  return (
    <section aria-label="Góc CYBRIX" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Góc CYBRIX</h2>
          <p className="workspace-muted mt-1 text-sm">Không gian, dịch vụ và ưu đãi dành cho bạn.</p>
        </div>
        <span className="workspace-muted flex items-center gap-2 text-xs">
          <Maximize2 className="h-4 w-4" />
          Chọn ảnh để xem đầy đủ
        </span>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {(Object.keys(media) as MediaKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setSelected(key)}
            className={`group workspace-panel overflow-hidden text-left transition-shadow hover:shadow-lg ${key === 'arena' ? 'md:col-span-2' : ''}`}
            aria-label={`Xem ${media[key].title}`}
          >
            <div
              className={`relative overflow-hidden bg-[#0b1524] ${key === 'arena' ? 'h-[260px] sm:h-[340px]' : 'aspect-[16/10] sm:aspect-video'}`}
            >
              <img
                src={media[key].src}
                srcSet={`${media[key].src.replace('.webp', '-small.webp')} 640w, ${media[key].src} ${key === 'arena' ? 1024 : key === 'lounge' ? 1400 : 1672}w`}
                sizes={
                  key === 'arena'
                    ? '(min-width: 1024px) calc(100vw - 336px), 100vw'
                    : '(min-width: 1024px) calc((100vw - 356px) / 2), (min-width: 768px) 50vw, 100vw'
                }
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.02] ${key === 'arena' || key === 'lounge' ? 'object-cover' : 'object-contain'}`}
              />
              <span className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl bg-black/65 text-white">
                <Maximize2 className="h-5 w-5" />
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 p-5">
              <span className="text-lg font-semibold">{media[key].title}</span>
              <span className="text-xs font-medium text-brand">Xem ảnh lớn</span>
            </div>
            {(key === 'offers' || key === 'pricing') && (
              <p className="workspace-muted -mt-2 px-5 pb-5 text-xs">Ấn phẩm tham khảo</p>
            )}
          </button>
        ))}
      </div>
      {selected && <MediaDialog item={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

export function PosterPreview({ item, label }: { item: 'pricing' | 'offers'; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary text-xs">
        <Image className="h-4 w-4" />
        {label}
      </button>
      {open && <MediaDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

export function FoodBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`brand-hero relative isolate flex items-center overflow-hidden rounded-2xl bg-[#071426] text-white ${compact ? 'min-h-[260px] p-6 sm:p-8' : 'min-h-[340px] p-6 sm:p-10'}`}
    >
      <img
        src={brandAssets.menu}
        alt=""
        aria-hidden="true"
        width={1672}
        height={941}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_82%] sm:left-[24%] sm:w-[76%]"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#091425] via-[#091425]/80 to-[#091425]/10" />
      <div className="relative max-w-md">
        <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-200">
          <UtensilsCrossed className="h-3.5 w-3.5" />
          CYBRIX Kitchen
        </p>
        <p
          className={`${compact ? 'text-3xl' : 'text-3xl sm:text-4xl'} font-semibold leading-tight tracking-tight`}
        >
          Nạp năng lượng.
          <br />
          Tiếp nhịp cuộc chơi.
        </p>
        <p className="mt-4 max-w-[320px] text-base leading-7 text-slate-200">
          Món nóng, đồ ăn nhẹ và nước uống. Chọn món bên dưới, quầy phục vụ tại máy.
        </p>
      </div>
    </div>
  );
}
