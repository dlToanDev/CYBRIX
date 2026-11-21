import { Injectable } from '@nestjs/common';
import { Prisma, PricingRule } from '@prisma/client';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreatePricingRuleDto } from './pricing.dto';

const isOverlap = (e: unknown) => /23P01|pricing_rules_no_overlap|conflicting key value violates exclusion/i.test(String((e as Error)?.message ?? e));
const overlap = () => Errors.conflict('PRICING_OVERLAP', 'Khoảng hiệu lực chồng với bảng giá khác của khu này');

export const toPricingDto = (r: PricingRule) => ({
  id: r.id,
  zoneId: r.zoneId,
  pricePerHourVnd: r.pricePerHourVnd,
  startsAt: r.startsAt,
  endsAt: r.endsAt,
  createdBy: r.createdBy,
  createdAt: r.createdAt,
});

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(zoneId?: string) {
    return this.prisma.pricingRule
      .findMany({ where: zoneId ? { zoneId } : {}, orderBy: [{ zoneId: 'asc' }, { startsAt: 'desc' }] })
      .then((rs) => rs.map(toPricingDto));
  }

  /** Giá hiệu lực tại thời điểm `at`: starts_at ≤ at < coalesce(ends_at, ∞). */
  async getEffectiveRate(zoneId: string, at: Date, tx?: Prisma.TransactionClient): Promise<{ ruleId: string; pricePerHourVnd: number }> {
    const r = await (tx ?? this.prisma).pricingRule.findFirst({
      where: { zoneId, startsAt: { lte: at }, OR: [{ endsAt: null }, { endsAt: { gt: at } }] },
      orderBy: { startsAt: 'desc' },
    });
    if (!r) throw Errors.unprocessable('PRICING_NOT_FOUND', 'Khu này chưa có bảng giá hiệu lực');
    return { ruleId: r.id, pricePerHourVnd: r.pricePerHourVnd };
  }

  /**
   * Tạo rule mới. Nếu rule mới không có ngày kết thúc và bắt đầu SAU rule đang mở → đóng rule cũ tại startsAt
   * (UPDATE duy nhất được phép trên pricing_rules). Còn lại chồng khoảng → 409 PRICING_OVERLAP (exclusion constraint).
   */
  async create(actorId: string, dto: CreatePricingRuleDto) {
    if (dto.endsAt && dto.endsAt <= dto.startsAt) {
      throw Errors.unprocessable('VALIDATION_FAILED', 'Ngày kết thúc phải sau ngày bắt đầu', [{ field: 'endsAt', constraints: ['afterStartsAt'] }]);
    }
    if (!(await this.prisma.zone.findUnique({ where: { id: dto.zoneId } }))) throw Errors.notFound('Không tìm thấy khu');
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Tuần tự hóa thay đổi giá trong cùng zone
        await tx.$queryRaw`SELECT id FROM zones WHERE id = ${dto.zoneId}::uuid FOR UPDATE`;
        const open = await tx.pricingRule.findFirst({ where: { zoneId: dto.zoneId, endsAt: null } });
        let previousRuleEndsAt: Date | null = null;
        if (open && !dto.endsAt) {
          if (dto.startsAt <= open.startsAt) throw overlap();
          await tx.pricingRule.update({ where: { id: open.id }, data: { endsAt: dto.startsAt } });
          previousRuleEndsAt = dto.startsAt;
        }
        const r = await tx.pricingRule.create({
          data: { zoneId: dto.zoneId, pricePerHourVnd: dto.pricePerHourVnd, startsAt: dto.startsAt, endsAt: dto.endsAt ?? null, createdBy: actorId },
        });
        await this.audit.log(
          {
            actorId,
            action: 'PRICE_CHANGED',
            entityType: 'pricing_rule',
            entityId: r.id,
            before: open ? { ruleId: open.id, pricePerHourVnd: open.pricePerHourVnd, startsAt: open.startsAt, endsAt: open.endsAt } : {},
            after: { ruleId: r.id, pricePerHourVnd: r.pricePerHourVnd, startsAt: r.startsAt, endsAt: r.endsAt, previousRuleEndsAt },
            metadata: { zoneId: dto.zoneId },
          },
          tx,
        );
        return toPricingDto(r);
      });
    } catch (e) {
      if (isOverlap(e)) throw overlap();
      throw e;
    }
  }
}
