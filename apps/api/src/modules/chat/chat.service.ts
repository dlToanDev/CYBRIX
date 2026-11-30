import { HttpStatus, Injectable } from '@nestjs/common';
import { ChatMessage, Prisma } from '@prisma/client';
import type { UserActor } from '../../common/actor';
import { Clock } from '../../common/clock';
import { AppError, Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ChatBus } from './chat-bus.service';
import { ChatHistoryDto, ChatInboxDto, SendChatDto } from './chat.dto';
import { ClientService } from './client.service';

const info = {
  station: { select: { code: true } },
  customer: { select: { userId: true, displayName: true } },
  clientConnection: { include: { authSession: { include: { user: { include: { role: true } } } } } },
} as const;
type Conversation = Prisma.GamingSessionGetPayload<{ include: typeof info }>;

@Injectable()
export class ChatService {
  constructor(
    private readonly db: PrismaService,
    private readonly client: ClientService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly bus: ChatBus,
  ) {}

  scope(a: UserActor): Prisma.GamingSessionWhereInput {
    if (a.permissions.has('chat.manage')) return {};
    if (a.role === 'CUSTOMER' && a.permissions.has('self.read')) return { customer: { userId: a.id } };
    throw Errors.forbidden();
  }

  async conversation(a: UserActor, id: string) {
    const s = await this.db.gamingSession.findFirst({ where: { id, ...this.scope(a) }, include: info });
    if (!s) throw Errors.notFound('Không tìm thấy cuộc trò chuyện');
    return s;
  }

  private summary(a: UserActor, s: Conversation) {
    const online = s.status === 'ACTIVE' && this.client.online(s.clientConnection);
    return {
      sessionId: s.id,
      stationCode: s.station.code,
      customerName: s.customer?.displayName ?? 'Khách vãng lai',
      status: s.status,
      online,
      canSend:
        online && (a.permissions.has('chat.manage') || s.clientConnection?.authSessionId === a.sessionId),
      startedAt: s.startedAt,
    };
  }

  private dto(a: UserActor, m: ChatMessage) {
    return {
      id: m.id,
      sequence: m.sequence.toString(),
      content: m.content,
      senderName: m.senderName,
      senderKind: m.senderKind,
      mine: m.senderId === a.id,
      createdAt: m.createdAt,
    };
  }

  async inbox(a: UserActor, q: ChatInboxDto) {
    const base = this.scope(a);
    const where: Prisma.GamingSessionWhereInput = {
      AND: [base, { OR: [{ clientConnection: { isNot: null } }, { chatMessages: { some: {} } }] }],
    };
    // Online filtering also checks the login's validity, not just the browser heartbeat.
    if (q.filter === 'online') {
      where.status = 'ACTIVE';
      where.clientConnection = this.client.onlineWhere();
    }
    const [rows, total] = await Promise.all([
      this.db.gamingSession.findMany({
        where,
        orderBy: [{ chatActivityAt: { sort: 'desc', nulls: 'last' } }, { startedAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: {
          ...info,
          chatMessages: { orderBy: { sequence: 'desc' }, take: 1 },
          chatReads: { where: { userId: a.id } },
        },
      }),
      this.db.gamingSession.count({ where }),
    ]);
    const items = await Promise.all(
      rows.map(async (s) => ({
        ...this.summary(a, s),
        latestMessage: s.chatMessages[0] ? this.dto(a, s.chatMessages[0]) : null,
        unreadCount: await this.db.chatMessage.count({
          where: {
            sessionId: s.id,
            senderId: { not: a.id },
            sequence: { gt: s.chatReads[0]?.lastReadSequence ?? 0n },
          },
        }),
      })),
    );
    return { items, total, page: q.page };
  }

  async unread(a: UserActor) {
    this.scope(a);
    const staff = a.permissions.has('chat.manage');
    const rows = await this.db.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count
      FROM chat_messages m JOIN gaming_sessions s ON s.id = m.session_id
      LEFT JOIN customers c ON c.id = s.customer_id
      LEFT JOIN chat_reads r ON r.session_id = m.session_id AND r.user_id = ${a.id}::uuid
      WHERE m.sender_id <> ${a.id}::uuid AND m.sequence > COALESCE(r.last_read_sequence, 0)
        AND (${staff} OR c.user_id = ${a.id}::uuid)`;
    return { count: Number(rows[0].count) };
  }

  async history(a: UserActor, id: string, q: ChatHistoryDto) {
    const s = await this.conversation(a, id);
    let before: bigint | undefined;
    if (q.before) {
      const anchor = await this.db.chatMessage.findFirst({ where: { id: q.before, sessionId: id } });
      if (!anchor) throw Errors.notFound('Không tìm thấy mốc tin nhắn');
      before = anchor.sequence;
    }
    const messages = await this.db.chatMessage.findMany({
      where: { sessionId: id, sequence: before === undefined ? undefined : { lt: before } },
      orderBy: { sequence: 'desc' },
      take: q.limit + 1,
    });
    return {
      conversation: this.summary(a, s),
      items: messages
        .slice(0, q.limit)
        .reverse()
        .map((m) => this.dto(a, m)),
      hasMore: messages.length > q.limit,
    };
  }

  async send(a: UserActor, id: string, dto: SendChatDto) {
    await this.conversation(a, id);
    const replay = async () => {
      const existing = await this.db.chatMessage.findUnique({
        where: { senderId_clientMessageId: { senderId: a.id, clientMessageId: dto.clientMessageId } },
      });
      if (existing && (existing.sessionId !== id || existing.content !== dto.content))
        throw Errors.unprocessable('CHAT_MESSAGE_ID_REUSED', 'Mã tin nhắn đã được dùng cho nội dung khác');
      return existing;
    };
    const existing = await replay();
    if (existing) return this.dto(a, existing);
    let m: ChatMessage;
    try {
      m = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM gaming_sessions WHERE id = ${id}::uuid FOR UPDATE`;
        const s = await tx.gamingSession.findFirst({ where: { id, ...this.scope(a) }, include: info });
        if (!s) throw Errors.notFound();
        if (s.status !== 'ACTIVE' || !this.client.online(s.clientConnection))
          throw Errors.conflict('CLIENT_OFFLINE', 'Máy khách đã ngắt kết nối hoặc phiên chơi đã kết thúc');
        if (!a.permissions.has('chat.manage') && s.clientConnection?.authSessionId !== a.sessionId)
          throw Errors.forbidden('Cần đăng nhập tại màn hình máy khách để gửi tin');
        const duplicate = await tx.chatMessage.findUnique({
          where: { senderId_clientMessageId: { senderId: a.id, clientMessageId: dto.clientMessageId } },
        });
        if (duplicate) {
          if (duplicate.sessionId !== id || duplicate.content !== dto.content)
            throw Errors.unprocessable('CHAT_MESSAGE_ID_REUSED', 'Mã tin nhắn đã được dùng');
          return duplicate;
        }
        const recent = await tx.chatMessage.count({
          where: {
            sessionId: id,
            senderId: a.id,
            createdAt: { gte: new Date(this.clock.now().getTime() - 60_000) },
          },
        });
        if (recent >= 30)
          throw new AppError(
            'CHAT_RATE_LIMITED',
            'Tối đa 30 tin mỗi phút trong một cuộc trò chuyện',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        const message = await tx.chatMessage.create({
          data: {
            sessionId: id,
            senderId: a.id,
            senderKind: a.permissions.has('chat.manage') ? 'STAFF' : 'CUSTOMER',
            senderName: a.permissions.has('chat.manage') ? a.username : s.customer!.displayName,
            content: dto.content,
            clientMessageId: dto.clientMessageId,
            createdAt: this.clock.now(),
          },
        });
        await tx.gamingSession.update({ where: { id }, data: { chatActivityAt: message.createdAt } });
        await this.audit.log(
          {
            actorId: a.id,
            action: 'CHAT_MESSAGE_SENT',
            entityType: 'gaming_session',
            entityId: id,
            metadata: {
              messageId: message.id,
              senderKind: message.senderKind,
              contentLength: dto.content.length,
            },
          },
          tx,
        );
        return message;
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      const duplicate = await replay();
      if (!duplicate) throw e;
      m = duplicate;
    }
    this.bus.publish(id);
    return this.dto(a, m);
  }

  async read(a: UserActor, id: string, messageId: string) {
    await this.conversation(a, id);
    const m = await this.db.chatMessage.findFirst({ where: { id: messageId, sessionId: id } });
    if (!m) throw Errors.notFound('Không tìm thấy tin nhắn');
    await this.db.$executeRaw`INSERT INTO chat_reads (session_id, user_id, last_read_sequence)
      VALUES (${id}::uuid, ${a.id}::uuid, ${m.sequence}) ON CONFLICT (session_id, user_id)
      DO UPDATE SET last_read_sequence = GREATEST(chat_reads.last_read_sequence, EXCLUDED.last_read_sequence)`;
    this.bus.publish(id);
    return { lastReadSequence: m.sequence.toString() };
  }
}
