import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateCustomerDto, UpdateCustomerDto } from './customers.dto';

const INCLUDE = { wallet: true } satisfies Prisma.CustomerInclude;
type Row = Prisma.CustomerGetPayload<{ include: typeof INCLUDE }>;

export const toCustomerDto = (c: Row) => ({
  id: c.id,
  displayName: c.displayName,
  phone: c.phone,
  isSimulated: c.isSimulated,
  hasPortalAccount: c.userId !== null,
  walletId: c.wallet?.id ?? null,
  walletBalanceVnd: Number(c.wallet?.balanceVnd ?? 0),
  createdAt: c.createdAt,
});
export type CustomerDto = ReturnType<typeof toCustomerDto>;

/** Escape ký tự đại diện của LIKE để tìm kiếm theo nghĩa đen. */
const likeLiteral = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(q: string | undefined, page: number, limit: number) {
    const term = q ? likeLiteral(q) : undefined;
    const where: Prisma.CustomerWhereInput = term
      ? { OR: [{ displayName: { contains: term, mode: 'insensitive' } }, { phone: { contains: term } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.customer.findMany({ where, include: INCLUDE, orderBy: [{ displayName: 'asc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.customer.count({ where }),
    ]);
    return { items: rows.map(toCustomerDto), total, page };
  }

  async get(id: string): Promise<CustomerDto> {
    const c = await this.prisma.customer.findUnique({ where: { id }, include: INCLUDE });
    if (!c) throw Errors.notFound('Không tìm thấy khách hàng');
    return toCustomerDto(c);
  }

  async create(actorId: string, dto: CreateCustomerDto): Promise<CustomerDto> {
    return this.prisma.$transaction(async (tx) => {
      const c = await tx.customer.create({
        data: { displayName: dto.displayName, phone: dto.phone ?? null, wallet: { create: {} } },
        include: INCLUDE,
      });
      await this.audit.log(
        { actorId, action: 'CUSTOMER_CREATED', entityType: 'customer', entityId: c.id, after: { displayName: c.displayName, phone: c.phone } },
        tx,
      );
      return toCustomerDto(c);
    });
  }

  async update(id: string, dto: UpdateCustomerDto): Promise<CustomerDto> {
    await this.get(id);
    const c = await this.prisma.customer.update({ where: { id }, data: dto, include: INCLUDE });
    return toCustomerDto(c);
  }
}
