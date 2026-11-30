import { Injectable } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SaveAnnouncementDto, ToggleAnnouncementDto, UpdateAnnouncementDto } from './announcements.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly db: PrismaService,
    private readonly clock: Clock,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.db.announcement.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  }

  private data(dto: SaveAnnouncementDto) {
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (startsAt && endsAt && endsAt <= startsAt)
      throw Errors.unprocessable('INVALID_SCHEDULE', 'Thời gian kết thúc phải sau thời gian bắt đầu');
    return { title: dto.title, content: dto.content, enabled: dto.enabled, startsAt, endsAt };
  }

  async create(actor: UserActor, dto: SaveAnnouncementDto) {
    const data = this.data(dto);
    return this.db.$transaction(async (tx) => {
      const item = await tx.announcement.create({ data });
      await this.audit.log(
        {
          actorId: actor.id,
          action: 'ANNOUNCEMENT_CHANGED',
          entityType: 'announcement',
          entityId: item.id,
          metadata: { version: item.version, enabled: item.enabled },
        },
        tx,
      );
      return item;
    });
  }

  async update(actor: UserActor, id: string, dto: UpdateAnnouncementDto | ToggleAnnouncementDto) {
    const data = 'title' in dto ? this.data(dto) : { enabled: dto.enabled };
    return this.db.$transaction(async (tx) => {
      const result = await tx.announcement.updateMany({
        where: { id, version: dto.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (!result.count) {
        if (!(await tx.announcement.findUnique({ where: { id } })))
          throw Errors.notFound('Không tìm thấy thông báo');
        throw Errors.conflict('ANNOUNCEMENT_CHANGED', 'Thông báo đã thay đổi, hãy tải lại trước khi lưu');
      }
      const item = await tx.announcement.findUniqueOrThrow({ where: { id } });
      await this.audit.log(
        {
          actorId: actor.id,
          action: 'ANNOUNCEMENT_CHANGED',
          entityType: 'announcement',
          entityId: id,
          metadata: { version: item.version, enabled: item.enabled },
        },
        tx,
      );
      return item;
    });
  }

  private customer(actor: UserActor) {
    if (actor.role !== 'CUSTOMER') throw Errors.forbidden('Chỉ tài khoản khách nhận thông báo ưu đãi');
  }

  async active(actor: UserActor) {
    this.customer(actor);
    const now = this.clock.now();
    const items = await this.db.announcement.findMany({
      where: {
        enabled: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        ],
      },
      include: { dismissals: { where: { userId: actor.id }, select: { version: true } } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return items
      .filter((item) => !item.dismissals.some((d) => d.version === item.version))
      .map(({ dismissals: _dismissals, ...item }) => item);
  }

  async dismiss(actor: UserActor, id: string, version: number) {
    this.customer(actor);
    const item = await this.db.announcement.findUnique({ where: { id } });
    if (!item) throw Errors.notFound('Không tìm thấy thông báo');
    if (item.version !== version) throw Errors.conflict('ANNOUNCEMENT_CHANGED', 'Thông báo đã được cập nhật');
    await this.db.announcementDismissal.upsert({
      where: { announcementId_userId_version: { announcementId: id, userId: actor.id, version } },
      create: { announcementId: id, userId: actor.id, version },
      update: {},
    });
    return { dismissed: true };
  }
}
