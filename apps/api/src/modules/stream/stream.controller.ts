import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { StreamService } from './stream.service';

export const HEARTBEAT_MS = 25_000;

/** SSE một chiều server → client. Cần đăng nhập + stations.read. */
@Controller('stream')
export class StreamController {
  constructor(private readonly stream: StreamService) {}

  @Get()
  @RequirePermissions('stations.read')
  open(@Req() req: Request, @Res() res: Response): void {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write('retry: 3000\n\n');

    const sub = this.stream.events().subscribe((e) => {
      res.write(`event: ${e.type}\ndata: ${JSON.stringify(e.payload)}\n\n`);
    });
    const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    req.on('close', () => {
      clearInterval(beat);
      sub.unsubscribe();
    });
  }
}
