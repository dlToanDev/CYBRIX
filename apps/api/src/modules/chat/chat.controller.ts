import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { SESSION_COOKIE } from '../auth/cookies';
import { SessionStore } from '../auth/session.store';
import { ChatBus } from './chat-bus.service';
import { ChatHistoryDto, ChatInboxDto, ReadChatDto, SendChatDto } from './chat.dto';
import { ChatService } from './chat.service';

@Controller('chat')
@RequirePermissions()
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly bus: ChatBus,
    private readonly sessions: SessionStore,
  ) {}

  @Get('unread-count')
  unread(@CurrentActor() a: UserActor) {
    return this.chat.unread(a);
  }

  @Get('conversations') inbox(@CurrentActor() a: UserActor, @Query() q: ChatInboxDto) {
    return this.chat.inbox(a, q);
  }

  @Get('stream')
  stream(@CurrentActor() actor: UserActor, @Req() req: Request, @Res() res: Response) {
    this.chat.scope(actor);
    if (req.destroyed || res.destroyed) {
      res.end();
      return;
    }
    res.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    let closed = false;
    const token = req.cookies?.[SESSION_COOKIE] as string;
    const close = () => {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      sub.unsubscribe();
      res.end();
    };
    const validate = async () => {
      if (closed || req.destroyed || res.destroyed || res.writableEnded) {
        close();
        return false;
      }
      const s = await this.sessions.validate(token);
      if (!s || s.id !== actor.sessionId || s.user.id !== actor.id || s.user.role.code !== actor.role) {
        close();
        return false;
      }
      actor.permissions = new Set(s.user.role.permissions.map((rp) => rp.permission.code));
      try {
        this.chat.scope(actor);
      } catch {
        close();
        return false;
      }
      return !closed;
    };
    // Only scoped metadata is emitted; HTTP history rechecks ownership and returns content.
    const sub = this.bus.changes.subscribe(({ sessionId }) => {
      void (async () => {
        if (closed || !(await validate())) return;
        try {
          await this.chat.conversation(actor, sessionId);
        } catch {
          return;
        }
        if (!closed) res.write(`event: chat.updated\ndata: ${JSON.stringify({ sessionId })}\n\n`);
      })().catch(close);
    });
    const timer = setInterval(() => {
      void validate()
        .then((valid) => {
          if (valid && !closed) res.write(': ping\n\n');
        })
        .catch(close);
    }, 5_000);
    req.on('close', close);
    res.on('close', close);
    res.on('error', close);
  }

  @Get('sessions/:id/messages')
  history(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string, @Query() q: ChatHistoryDto) {
    return this.chat.history(a, id, q);
  }

  @Post('sessions/:id/messages')
  @HttpCode(201)
  send(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string, @Body() dto: SendChatDto) {
    return this.chat.send(a, id, dto);
  }

  @Post('sessions/:id/read')
  @HttpCode(200)
  read(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string, @Body() dto: ReadChatDto) {
    return this.chat.read(a, id, dto.messageId);
  }
}
