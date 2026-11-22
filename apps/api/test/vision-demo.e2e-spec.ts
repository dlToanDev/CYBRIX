import { INestApplication } from '@nestjs/common';
import { execFile } from 'child_process';
import { randomBytes } from 'crypto';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { resolve } from 'path';
import { promisify } from 'util';
import { runSeed } from '../prisma/seed-lib';
import { encryptSecret } from '../src/common/util/secret-box';
import { SeatMonitorService } from '../src/modules/seat-monitor/seat-monitor.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';
const execute = promisify(execFile);

describe('Generated video → Python pipeline → real API → mismatch (SIMULATED)', () => {
  let app: INestApplication, prisma: PrismaService, dir: string;
  const root = resolve(__dirname, '../../..');
  beforeAll(async () => {
    process.env.CAMERA_SECRET_KEY = randomBytes(32).toString('base64');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    await freeAllStations(prisma);
    dir = await mkdtemp(resolve(tmpdir(), 'cyberguard-video-demo-'));
    await app.listen(0, '127.0.0.1');
  });
  afterAll(async () => {
    await app?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  });
  it('publishes deterministic simulated events from decoded video and raises one review alert', async () => {
    const seat = await prisma.seat.findUniqueOrThrow({ where: { code: 'S-17' } });
    await prisma.seatCurrentState.deleteMany({ where: { seatId: seat.id } });
    await prisma.camera.create({
      data: {
        code: 'cam-video',
        name: 'Generated video DEMO',
        sourceType: 'SIMULATED',
        sourceRefEncrypted: encryptSecret('SIMULATED'),
        regions: {
          create: {
            seatId: seat.id,
            polygon: [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
          },
        },
      },
    });
    const video = resolve(dir, 'generated.avi'),
      fake = resolve(dir, 'boxes.json'),
      config = resolve(dir, 'camera.yaml');
    await execute('python3', [
      '-c',
      [
        'import cv2, numpy as np, sys',
        'writer=cv2.VideoWriter(sys.argv[1],cv2.VideoWriter_fourcc(*"MJPG"),10,(160,120))',
        'assert writer.isOpened()',
        'for _ in range(60): writer.write(np.full((120,160,3),128,dtype=np.uint8))',
        'writer.release()',
      ].join('\n'),
      video,
    ]);
    await writeFile(
      fake,
      JSON.stringify(
        Object.fromEntries(
          Array.from({ length: 60 }, (_, i) => [i, i >= 10 ? [[40, 20, 120, 110, 0.95]] : []]),
        ),
      ),
    );
    await writeFile(
      config,
      `camera_id: cam-video\nsource: ${JSON.stringify(video)}\nprocess_fps: 5\nframe_width: 160\nseats:\n  - seat_id: S-17\n    polygon: [[0,0],[1,0],[1,1],[0,1]]\n`,
    );
    const address = app.getHttpServer().address();
    const args = [
      '-m',
      'cyberguard_vision.run',
      '--config',
      config,
      '--video',
      video,
      '--detector',
      `fake:${fake}`,
      '--start-at',
      new Date(Date.now() - 240000).toISOString(),
      '--api',
      `http://127.0.0.1:${address.port}`,
      '--spool',
      resolve(dir, 'spool.jsonl'),
    ];
    const env = {
      ...process.env,
      PYTHONPATH: resolve(root, 'services/image-processing'),
      CG_VISION_TOKEN: TEST_SEED.SEED_VISION_TOKEN,
    };
    const first = await execute('python3', args, { cwd: root, env, timeout: 15000 });
    const summary = JSON.parse(first.stdout.trim());
    expect(summary).toMatchObject({ source: 'SIMULATED', processed_frames: 30, rejected: 0, spooled: 0 });
    expect(summary.accepted).toBeGreaterThan(0);
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId: seat.id } })).toMatchObject({
      occupancy: 'OCCUPIED',
      source: 'SIMULATED',
    });
    const observedCount = await prisma.seatObservation.count({ where: { seatId: seat.id } });
    const second = await execute('python3', args, { cwd: root, env, timeout: 15000 });
    expect(JSON.parse(second.stdout.trim()).duplicate).toBe(observedCount);
    expect(await prisma.seatObservation.count({ where: { seatId: seat.id } })).toBe(observedCount);
    const result = await app.get(SeatMonitorService).tick(new Date());
    expect(result.mismatchesRaised).toBeGreaterThanOrEqual(1);
    const alerts = await prisma.securityAlert.findMany({
      where: { entityId: seat.id, type: 'SEAT_OCCUPIED_NO_SESSION' },
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].evidence).toMatchObject({ source: 'SIMULATED' });
  });
});
