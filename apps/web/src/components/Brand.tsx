export const brandAssets = {
  mark: '/brand/cybrix-mark.webp',
  original: '/brand/cybrix-original.webp',
  arena: '/brand/room-arena.webp',
  lounge: '/brand/room-lounge.webp',
  menu: '/brand/menu-poster.webp',
  pricing: '/brand/pricing-poster.webp',
  offers: '/brand/offers-poster.webp',
} as const;

export function BrandLogo({
  className = '',
  subtitle = 'GAMING',
  inverse = false,
}: {
  className?: string;
  subtitle?: string;
  inverse?: boolean;
}) {
  return (
    <div
      className={`brand-lockup flex shrink-0 items-center gap-2.5 ${inverse ? 'brand-lockup-inverse' : ''} ${className}`}
      aria-label="CYBRIX Gaming"
    >
      <img
        src={brandAssets.mark}
        alt=""
        aria-hidden="true"
        width={56}
        height={56}
        className="brand-mark h-16 w-16 shrink-0 object-contain"
      />
      <div>
        <span className="brand-wordmark block text-[30px] font-extrabold italic leading-none tracking-[-0.045em]">
          CYBRIX
        </span>
        <span className="brand-label mt-2 block text-[0.625rem] font-medium uppercase leading-normal tracking-[0.14em]">
          {subtitle}
        </span>
      </div>
    </div>
  );
}

export function RoomPhoto({
  room = 'arena',
  className = '',
  eager = false,
  decorative = false,
  sizes = '(min-width: 1024px) 55vw, 100vw',
}: {
  room?: 'arena' | 'lounge';
  className?: string;
  eager?: boolean;
  decorative?: boolean;
  sizes?: string;
}) {
  const width = room === 'arena' ? 1024 : 1400;
  return (
    <img
      src={brandAssets[room]}
      srcSet={`${brandAssets[room].replace('.webp', '-small.webp')} 640w, ${brandAssets[room]} ${width}w`}
      sizes={sizes}
      alt={
        decorative
          ? ''
          : room === 'arena'
            ? 'Dãy máy gaming với ánh sáng xanh tại phòng máy'
            : 'Không gian phòng máy với ghế gaming và đèn tím'
      }
      aria-hidden={decorative || undefined}
      width={width}
      height={room === 'arena' ? 1024 : 900}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
