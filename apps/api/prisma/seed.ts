import { PrismaClient } from '@prisma/client';
import { runSeed } from './seed-lib';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    console.error('Seed bị từ chối khi NODE_ENV=production');
    process.exit(1);
  }
  const prisma = new PrismaClient();
  try {
    await runSeed(prisma, process.env);
    console.log('Seed hoàn tất.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
