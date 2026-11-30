import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { startDemo } from '../scripts/iot/server.js';
const envFile = new URL('../.env', import.meta.url);
let port = 3210;
let live = false;
try {
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const { values } = parseArgs({
    options: {
      live: { type: 'boolean', default: false },
      port: { type: 'string', default: '3210' },
      api: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) {
    process.stdout.write(
      'CyberGuard IoT demo · SIMULATED\n\nnpm run demo:iot [-- --live --api=http://localhost:3000 --port=3210]\nMặc định: bản xem tại máy, không cần phần cứng hoặc API.\n--live: cấu hình camera DEMO S-08/S-09 và gửi quan sát bằng service token.\n',
    );
  } else {
    port = Number(values.port);
    live = values.live;
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('INVALID_PORT');
    const demo = await startDemo({ port, live: values.live, apiUrl: values.api });
    process.stdout.write(
      `IoT Lab: ${demo.url}\nNguồn: SIMULATED · ${values.live ? 'LIVE API' : 'OFFLINE, không gửi vào API'}\nNhấn Ctrl+C để dừng.\n`,
    );
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      await demo.stop();
    };
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
  }
} catch (error) {
  let message;
  if (error.code === 'EADDRINUSE') {
    const alternatePort = port === 65535 ? 3210 : port + 1;
    message = `Cổng ${port} đang được sử dụng. Nếu demo đã chạy, mở http://127.0.0.1:${port}.\nĐể chạy bản khác: npm run demo:iot -- ${live ? '--live ' : ''}--port=${alternatePort}`;
  } else if (['EACCES', 'EPERM'].includes(error.code)) {
    message = `Không có quyền mở cổng ${port}. Thử một cổng khác bằng npm run demo:iot -- --port=3211.`;
  } else if (error.message === 'INVALID_PORT') {
    message = 'Cổng không hợp lệ. Dùng --port với số nguyên từ 1 đến 65535.';
  } else if (error.code?.startsWith('ERR_PARSE_ARGS')) {
    message = 'Tham số không hợp lệ. Xem hướng dẫn: npm run demo:iot -- --help';
  } else if (error.message === 'LIVE_ENV_REQUIRED') {
    message = 'Chế độ --live cần SEED_ADMIN_PASSWORD và CG_SEATSYNC_TOKEN hoặc SEED_SEATSYNC_TOKEN trong .env.';
  } else {
    message = live
      ? 'Không mở được demo IoT LIVE. Kiểm tra API, tài khoản seed, service token và dữ liệu ghế demo.'
      : 'Không mở được demo IoT OFFLINE. Kiểm tra Node.js >=22 và quyền đọc cấu hình .env; chế độ này không cần API hay token.';
  }
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
