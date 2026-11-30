const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'docs/menugame');
const targetDir = path.join(rootDir, 'images/menu');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const items = [
  {
    code: 'MI-TRUNG',
    name: 'Mì trứng',
    category: 'FOOD',
    priceVnd: 20000,
    description: 'Mì tôm nóng hổi nấu cùng trứng và hành lá tươi ngon.',
    imageFile: 'Mì Tôm Cyber Gaming Neon.png',
    slug: 'mi-trung.png',
  },
  {
    code: 'MI-XAO-BO',
    name: 'Mì xào bò',
    category: 'FOOD',
    priceVnd: 35000,
    description: 'Mì xào thịt bò và rau củ, phục vụ nóng tại máy.',
  },
  {
    code: 'COM-CHIEN',
    name: 'Cơm chiên trứng',
    category: 'FOOD',
    priceVnd: 30000,
    description: 'Cơm chiên trứng và rau củ.',
  },
  {
    code: 'COM-DUA-BO',
    name: 'Cơm rang dưa bò',
    category: 'FOOD',
    priceVnd: 40000,
    description: 'Cơm rang dưa chua xào thịt bò đậm đà, nóng hổi tại máy.',
    imageFile: 'Cơm Rang Dưa Bò Neon Gaming.png',
    slug: 'com-dua-bo.png',
  },
  {
    code: 'BANH-MI',
    name: 'Bánh mì',
    category: 'FOOD',
    priceVnd: 25000,
    description: 'Bánh mì kẹp nóng giòn, đầy đủ nhân thịt, pate và rau tươi.',
    imageFile: 'Bánh Mì Neon Phong Cách Cyberpunk.png',
    slug: 'banh-mi.png',
  },
  {
    code: 'GA-RAN',
    name: 'Gà rán',
    category: 'FOOD',
    priceVnd: 35000,
    description: 'Gà rán giòn rụm bên ngoài, mềm ẩm bên trong, ăn kèm tương ớt.',
    imageFile: 'Gà Rán Neon Phong Cách Gaming.png',
    slug: 'ga-ran.png',
  },
  {
    code: 'COMBO-GA-PEPSI',
    name: 'Combo gà rán Pepsi',
    category: 'FOOD',
    priceVnd: 45000,
    description: 'Combo tiết kiệm gồm gà rán giòn rụm và ly Pepsi mát lạnh sảng khoái.',
    imageFile: 'Combo gà rán Pepsi neon gaming.png',
    slug: 'combo-ga-pepsi.png',
  },
  {
    code: 'KHOAI-TAY-CHIEN',
    name: 'Khoai tây chiên',
    category: 'FOOD',
    priceVnd: 25000,
    description: 'Khoai tây chiên vàng ươm giòn tan, rắc nhẹ muối tiêu thơm lừng.',
    imageFile: 'Khoai Tây Chiên Cyberpunk Rực Lửa.png',
    slug: 'khoai-tay-chien.png',
  },
  {
    code: 'XUC-XICH',
    name: 'Xúc xích chiên',
    category: 'FOOD',
    priceVnd: 15000,
    description: 'Xúc xích chiên thơm lừng kèm tương cà và tương ớt.',
    imageFile: 'Xúc xích neon phong cách gaming.png',
    slug: 'xuc-xich.png',
  },
  {
    code: 'NUOC-SUOI',
    name: 'Nước suối',
    category: 'DRINK',
    priceVnd: 10000,
    description: 'Nước khoáng tinh khiết đóng chai 500 ml mát lạnh.',
    imageFile: 'Nước Khoáng Cybrix Gaming Neon.png',
    slug: 'nuoc-suoi.png',
  },
  {
    code: 'COCA',
    name: 'Coca-Cola',
    category: 'DRINK',
    priceVnd: 15000,
    description: 'Lon 330 ml ướp lạnh, kèm ly đá theo yêu cầu.',
    imageFile: 'Áp Phích Nước Ngọt Cyberpunk Rực Sáng.png',
    slug: 'coca.png',
  },
  {
    code: 'BO-HUC',
    name: 'Bò Húc',
    category: 'DRINK',
    priceVnd: 20000,
    description: 'Nước tăng lực Bò Húc (Red Bull) 250 ml mát lạnh, duy trì tỉnh táo.',
    imageFile: 'Áp Phích Bò Húc Cyberpunk Neon.png',
    slug: 'bo-huc.png',
  },
  {
    code: 'CA-PHE-SUA',
    name: 'Cà phê sữa đá',
    category: 'DRINK',
    priceVnd: 20000,
    description: 'Cà phê pha phin với sữa đặc sánh mịn.',
    imageFile: 'Cà phê Cybrix giữa ánh neon.png',
    slug: 'ca-phe-sua.png',
  },
  {
    code: 'BAC-XIU',
    name: 'Bạc xỉu',
    category: 'DRINK',
    priceVnd: 25000,
    description: 'Bạc xỉu ba tầng béo ngậy vị sữa thơm ngọt hòa quyện cà phê phin.',
    imageFile: 'Bạc Xỉu Neon Cybrix Gaming.png',
    slug: 'bac-xiu.png',
  },
  {
    code: 'TRA-DAO',
    name: 'Trà đào',
    category: 'DRINK',
    priceVnd: 25000,
    description: 'Trà đào thơm mát kèm miếng đào ngâm giòn ngọt.',
    imageFile: 'Trà Đào Neon CYBRIX Gaming.png',
    slug: 'tra-dao.png',
  },
  {
    code: 'TRA-SUA',
    name: 'Trà sữa',
    category: 'DRINK',
    priceVnd: 30000,
    description: 'Trà sữa đậm đà vị trà thanh ngọt, kèm trân châu dẻo thơm.',
    imageFile: 'Trà Sữa Cybrix Gaming Neon.png',
    slug: 'tra-sua.png',
  },
  {
    code: 'TRA-TAC',
    name: 'Trà tắc',
    category: 'DRINK',
    priceVnd: 15000,
    description: 'Trà tắc chua ngọt thanh mát, giải nhiệt cực đã khi chơi game.',
    imageFile: 'Trà Tắc Cyberpunk Rực Sáng.png',
    slug: 'tra-tac.png',
  },
  {
    code: 'SNACK',
    name: 'Snack khoai tây',
    category: 'OTHER',
    priceVnd: 12000,
    description: 'Gói snack giòn tan, chuẩn vị ăn vặt khi chơi game.',
    imageFile: 'Áp phích Bim Bim Gaming Neon.png',
    slug: 'snack.png',
  },
];

async function main() {
  const manifest = [];

  for (const item of items) {
    let imageData = null;
    let imageKey = null;

    if (item.imageFile) {
      const srcPath = path.join(srcDir, item.imageFile);
      const targetSlugPath = path.join(targetDir, item.slug);
      const targetOriginalPath = path.join(targetDir, item.imageFile);

      if (fs.existsSync(srcPath)) {
        // Copy to images/menu
        fs.copyFileSync(srcPath, targetOriginalPath);
        fs.copyFileSync(srcPath, targetSlugPath);

        // Process image with Sharp
        const buffer = await sharp(srcPath)
          .rotate()
          .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();

        imageData = Buffer.from(buffer);
        imageKey = crypto.createHash('sha256').update(buffer).digest('hex');

        manifest.push({
          code: item.code,
          name: item.name,
          category: item.category,
          original: item.imageFile,
          slug: item.slug,
          webpBytes: buffer.length,
          imageKey,
        });
      } else {
        console.warn(`File not found: ${srcPath}`);
      }
    }

    const data = {
      code: item.code,
      name: item.name,
      description: item.description,
      category: item.category,
      priceVnd: item.priceVnd,
      available: true,
      active: true,
      ...(imageData && imageKey ? { imageData, imageKey } : {}),
    };

    const upserted = await prisma.menuItem.upsert({
      where: { code: item.code },
      update: {
        name: data.name,
        description: data.description,
        category: data.category,
        priceVnd: data.priceVnd,
        ...(imageData && imageKey ? { imageData, imageKey } : {}),
      },
      create: data,
    });

    console.log(`[UPSERTED] ${upserted.code.padEnd(16)} | ${upserted.name.padEnd(25)} | hasImage: ${Boolean(upserted.imageKey)}`);
  }

  fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`Successfully synced ${manifest.length} images to ${targetDir} and database.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
