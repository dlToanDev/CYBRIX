import { mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const output = resolve(root, 'apps/web/public/brand');
await mkdir(output, { recursive: true });

// Keep the supplied originals intact; crop at display time with object-fit.
const sources = [
  ['logo.png', 'cybrix-original', 640],
  ['916986121_1888525655830092_4238229441195254327_n.png', 'room-lounge', 1400],
  ['924252247_4743507195975353_3892917456199278674_n.png', 'room-arena', 1024],
  ['328d7434-cbf8-461d-b482-dcdf98895544.png', 'menu-poster', 1672],
  ['926360491_29726983560324659_7335690605692511577_n.png', 'pricing-poster', 1672],
  ['927468081_1712588220459596_2896387462113242706_n.png', 'offers-poster', 1672],
];
for (const [source, name, width] of sources) {
  const input = resolve(root, 'images', source);
  for (const size of [width, 640]) {
    const target = resolve(output, `${name}${size === width ? '' : '-small'}.webp`);
    await sharp(input)
      .rotate()
      .resize({ width: size, withoutEnlargement: true })
      .webp({ quality: name.includes('poster') ? 86 : 83, effort: 5 })
      .toFile(target);
    console.log(`${target.slice(root.length + 1)}: ${Math.round((await stat(target)).size / 1024)} KB`);
    if (width === 640) break;
  }
}

// The extracted mark is generated once with imagegen; resizing preserves its alpha.
const mark = resolve(root, 'images/brand/cybrix-mark-v1.png');
await sharp(mark)
  .resize(192, 192)
  .webp({ quality: 90, effort: 5 })
  .toFile(resolve(output, 'cybrix-mark.webp'));
await sharp(mark).resize(48, 48).png().toFile(resolve(output, 'favicon.png'));
