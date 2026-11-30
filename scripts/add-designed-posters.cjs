const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const rootDir = path.resolve(__dirname, '..');
const docsDir = path.join(rootDir, 'docs/menugame');
const menuImagesDir = path.join(rootDir, 'images/menu');

const newArt = [
  {
    code: 'MI-XAO-BO',
    name: 'Mì xào bò',
    category: 'FOOD',
    priceVnd: 35000,
    description: 'Mì xào thịt bò mềm cùng rau củ đậm vị, phục vụ nóng sốt tại máy.',
    sourceFile: '/home/sotatek/.gemini/antigravity-cli/brain/8ea216e7-1e0e-498c-9fab-e4e4457b6dda/mi_xao_bo_cybrix_poster_1795764112053.jpg',
    docsFileName: 'Mì Xào Bò Neon Gaming.png',
    slug: 'mi-xao-bo.png',
  },
  {
    code: 'COM-CHIEN',
    name: 'Cơm chiên trứng',
    category: 'FOOD',
    priceVnd: 30000,
    description: 'Cơm chiên trứng vàng ươm hạt tơi xốp, thơm nức mũi.',
    sourceFile: '/home/sotatek/.gemini/antigravity-cli/brain/8ea216e7-1e0e-498c-9fab-e4e4457b6dda/cybrix_com_chien_trung_poster_1795764121017.jpg',
    docsFileName: 'Cơm Chiên Trứng Neon Gaming.png',
    slug: 'com-chien.png',
  },
];

async function main() {
  const manifestPath = path.join(menuImagesDir, 'manifest.json');
  let manifest = [];
  if (fs.existsSync(manifestPath)) {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  }

  for (const item of newArt) {
    if (!fs.existsSync(item.sourceFile)) {
      console.error('Source missing:', item.sourceFile);
      continue;
    }

    const docsDest = path.join(docsDir, item.docsFileName);
    const slugDest = path.join(menuImagesDir, item.slug);
    const origDest = path.join(menuImagesDir, item.docsFileName);

    // Save as PNG
    const pngBuffer = await sharp(item.sourceFile).png().toBuffer();
    fs.writeFileSync(docsDest, pngBuffer);
    fs.writeFileSync(slugDest, pngBuffer);
    fs.writeFileSync(origDest, pngBuffer);

    // Create optimized WebP for database
    const webpBuffer = await sharp(pngBuffer)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const imageKey = crypto.createHash('sha256').update(webpBuffer).digest('hex');

    await prisma.menuItem.update({
      where: { code: item.code },
      data: {
        imageData: webpBuffer,
        imageKey,
        description: item.description,
      },
    });

    const existingIdx = manifest.findIndex((m) => m.code === item.code);
    const entry = {
      code: item.code,
      name: item.name,
      category: item.category,
      original: item.docsFileName,
      slug: item.slug,
      webpBytes: webpBuffer.length,
      imageKey,
    };
    if (existingIdx >= 0) {
      manifest[existingIdx] = entry;
    } else {
      manifest.push(entry);
    }

    console.log(
      `[UPDATED] ${item.code} | ${item.name} | key: ${imageKey.slice(0, 16)} | size: ${(webpBuffer.length / 1024).toFixed(1)} KB`,
    );
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('Manifest updated successfully.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
