import { Coffee, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import type { MenuCategory } from './types';

export function MenuImage({
  src,
  name,
  category,
  className = '',
}: {
  src?: string | null;
  name: string;
  category: MenuCategory;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const Icon = category === 'DRINK' ? Coffee : category === 'FOOD' ? UtensilsCrossed : ShoppingBag;
  const tone =
    category === 'FOOD'
      ? 'bg-orange-500/10 text-orange-600'
      : category === 'DRINK'
        ? 'bg-brand/10 text-brand'
        : 'bg-sky-500/10 text-sky-600';
  return (
    <div
      className={`flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl ${tone} ${className}`}
    >
      {src && src !== failedUrl ? (
        <img
          src={src}
          alt={`Ảnh ${name || 'món ăn'}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(src)}
        />
      ) : (
        <Icon className="h-10 w-10" strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  );
}
