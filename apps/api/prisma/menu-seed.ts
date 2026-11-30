import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

interface SeedItem {
  code: string;
  name: string;
  category: 'FOOD' | 'DRINK' | 'OTHER';
  priceVnd: number;
  description: string;
  imageFiles?: string[];
}

const items: SeedItem[] = [
  // Đồ ăn (FOOD)
  {
    code: 'MI-TRUNG',
    name: 'Mì trứng',
    category: 'FOOD',
    priceVnd: 20_000,
    description: 'Mì tôm nóng hổi nấu cùng trứng và hành lá tươi ngon.',
    imageFiles: ['mi-trung.png', 'Mì Tôm Cyber Gaming Neon.png'],
  },
  {
    code: 'MI-XAO-BO',
    name: 'Mì xào bò',
    category: 'FOOD',
    priceVnd: 35_000,
    description: 'Mì xào thịt bò mềm cùng rau củ đậm vị, phục vụ nóng sốt tại máy.',
    imageFiles: ['mi-xao-bo.png', 'Mì Xào Bò Neon Gaming.png'],
  },
  {
    code: 'COM-CHIEN',
    name: 'Cơm chiên trứng',
    category: 'FOOD',
    priceVnd: 30_000,
    description: 'Cơm chiên trứng vàng ươm hạt tơi xốp, thơm nức mũi.',
    imageFiles: ['com-chien.png', 'Cơm Chiên Trứng Neon Gaming.png'],
  },
  {
    code: 'COM-DUA-BO',
    name: 'Cơm rang dưa bò',
    category: 'FOOD',
    priceVnd: 40_000,
    description: 'Cơm rang dưa chua xào thịt bò đậm đà, nóng hổi tại máy.',
    imageFiles: ['com-dua-bo.png', 'Cơm Rang Dưa Bò Neon Gaming.png'],
  },
  {
    code: 'BANH-MI',
    name: 'Bánh mì',
    category: 'FOOD',
    priceVnd: 25_000,
    description: 'Bánh mì kẹp nóng giòn, đầy đủ nhân thịt, pate và rau tươi.',
    imageFiles: ['banh-mi.png', 'Bánh Mì Neon Phong Cách Cyberpunk.png'],
  },
  {
    code: 'GA-RAN',
    name: 'Gà rán',
    category: 'FOOD',
    priceVnd: 35_000,
    description: 'Gà rán giòn rụm bên ngoài, mềm ẩm bên trong, ăn kèm tương ớt.',
    imageFiles: ['ga-ran.png', 'Gà Rán Neon Phong Cách Gaming.png'],
  },
  {
    code: 'COMBO-GA-PEPSI',
    name: 'Combo gà rán Pepsi',
    category: 'FOOD',
    priceVnd: 45_000,
    description: 'Combo tiết kiệm gồm gà rán giòn rụm và ly Pepsi mát lạnh sảng khoái.',
    imageFiles: ['combo-ga-pepsi.png', 'Combo gà rán Pepsi neon gaming.png'],
  },
  {
    code: 'KHOAI-TAY-CHIEN',
    name: 'Khoai tây chiên',
    category: 'FOOD',
    priceVnd: 25_000,
    description: 'Khoai tây chiên vàng ươm giòn tan, rắc nhẹ muối tiêu thơm lừng.',
    imageFiles: ['khoai-tay-chien.png', 'Khoai Tây Chiên Cyberpunk Rực Lửa.png'],
  },
  {
    code: 'XUC-XICH',
    name: 'Xúc xích chiên',
    category: 'FOOD',
    priceVnd: 15_000,
    description: 'Xúc xích chiên thơm lừng kèm tương cà và tương ớt.',
    imageFiles: ['xuc-xich.png', 'Xúc xích neon phong cách gaming.png'],
  },
  // Nước uống (DRINK)
  {
    code: 'NUOC-SUOI',
    name: 'Nước suối',
    category: 'DRINK',
    priceVnd: 10_000,
    description: 'Nước khoáng tinh khiết đóng chai 500 ml mát lạnh.',
    imageFiles: ['nuoc-suoi.png', 'Nước Khoáng Cybrix Gaming Neon.png'],
  },
  {
    code: 'COCA',
    name: 'Coca-Cola',
    category: 'DRINK',
    priceVnd: 15_000,
    description: 'Lon 330 ml ướp lạnh, kèm ly đá theo yêu cầu.',
    imageFiles: ['coca.png', 'Áp Phích Nước Ngọt Cyberpunk Rực Sáng.png'],
  },
  {
    code: 'BO-HUC',
    name: 'Bò Húc',
    category: 'DRINK',
    priceVnd: 20_000,
    description: 'Nước tăng lực Bò Húc (Red Bull) 250 ml mát lạnh, duy trì tỉnh táo.',
    imageFiles: ['bo-huc.png', 'Áp Phích Bò Húc Cyberpunk Neon.png'],
  },
  {
    code: 'CA-PHE-SUA',
    name: 'Cà phê sữa đá',
    category: 'DRINK',
    priceVnd: 20_000,
    description: 'Cà phê pha phin với sữa đặc sánh mịn.',
    imageFiles: ['ca-phe-sua.png', 'Cà phê Cybrix giữa ánh neon.png'],
  },
  {
    code: 'BAC-XIU',
    name: 'Bạc xỉu',
    category: 'DRINK',
    priceVnd: 25_000,
    description: 'Bạc xỉu ba tầng béo ngậy vị sữa thơm ngọt hòa quyện cà phê phin.',
    imageFiles: ['bac-xiu.png', 'Bạc Xỉu Neon Cybrix Gaming.png'],
  },
  {
    code: 'TRA-DAO',
    name: 'Trà đào',
    category: 'DRINK',
    priceVnd: 25_000,
    description: 'Trà đào thơm mát kèm miếng đào ngâm giòn ngọt.',
    imageFiles: ['tra-dao.png', 'Trà Đào Neon CYBRIX Gaming.png'],
  },
  {
    code: 'TRA-SUA',
    name: 'Trà sữa',
    category: 'DRINK',
    priceVnd: 30_000,
    description: 'Trà sữa đậm đà vị trà thanh ngọt, kèm trân châu dẻo thơm.',
    imageFiles: ['tra-sua.png', 'Trà Sữa Cybrix Gaming Neon.png'],
  },
  {
    code: 'TRA-TAC',
    name: 'Trà tắc',
    category: 'DRINK',
    priceVnd: 15_000,
    description: 'Trà tắc chua ngọt thanh mát, giải nhiệt cực đã khi chơi game.',
    imageFiles: ['tra-tac.png', 'Trà Tắc Cyberpunk Rực Sáng.png'],
  },
  // Khác (OTHER)
  {
    code: 'SNACK',
    name: 'Snack khoai tây',
    category: 'OTHER',
    priceVnd: 12_000,
    description: 'Gói snack giòn tan, chuẩn vị ăn vặt khi chơi game.',
    imageFiles: ['snack.png', 'Áp phích Bim Bim Gaming Neon.png'],
  },
];

async function resolveImage(files?: string[]) {
  if (!files || !files.length) return null;
  const searchDirs = [
    path.resolve(__dirname, '../../../images/menu'),
    path.resolve(__dirname, '../../../docs/menugame'),
    path.resolve(process.cwd(), 'images/menu'),
    path.resolve(process.cwd(), 'docs/menugame'),
  ];
  for (const filename of files) {
    for (const dir of searchDirs) {
      const fullPath = path.join(dir, filename);
      if (fs.existsSync(fullPath)) {
        try {
          const buffer = await sharp(fullPath)
            .rotate()
            .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer();
          const imageKey = createHash('sha256').update(buffer).digest('hex');
          return { imageData: new Uint8Array(buffer), imageKey };
        } catch {
          // bỏ qua nếu lỗi giải mã ảnh
        }
      }
    }
  }
  return null;
}

/** Menu mẫu, thêm mã còn thiếu và cập nhật ảnh cho món chưa có ảnh. */
export async function seedMenu(prisma: PrismaClient) {
  for (const item of items) {
    const existing = await prisma.menuItem.findUnique({ where: { code: item.code } });
    const img = !existing?.imageKey ? await resolveImage(item.imageFiles) : null;

    if (existing) {
      if (img) {
        await prisma.menuItem.update({
          where: { code: item.code },
          data: { imageData: Buffer.from(img.imageData), imageKey: img.imageKey },
        });
      }
    } else {
      const initialImg = await resolveImage(item.imageFiles);
      await prisma.menuItem.create({
        data: {
          code: item.code,
          name: item.name,
          category: item.category,
          priceVnd: item.priceVnd,
          description: item.description,
          available: true,
          active: true,
          ...(initialImg
            ? { imageData: Buffer.from(initialImg.imageData), imageKey: initialImg.imageKey }
            : {}),
        },
      });
    }
  }
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const run = async () => {
    try {
      if (process.env.NODE_ENV === 'production') throw new Error('Không thêm menu mẫu trong production');
      await seedMenu(prisma);
      console.log('Đã thêm menu mẫu; các mã đang có được giữ nguyên.');
    } finally {
      await prisma.$disconnect();
    }
  };
  run().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
