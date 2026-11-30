import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { CreateCustomerAccountDto, CreateCustomerDto, UpdateCustomerDto } from './customers.dto';

const INCLUDE = {
  wallet: true,
  user: { select: { username: true, status: true } },
} satisfies Prisma.CustomerInclude;
type Row = Prisma.CustomerGetPayload<{ include: typeof INCLUDE }>;
const maskCitizenId = (value: string | null) => (value ? `••••••••${value.slice(-4)}` : null);

function customerConflict(e: unknown): never {
  if (isUniqueViolation(e)) {
    const target = (e as Prisma.PrismaClientKnownRequestError).meta?.target;
    if (/citizen_?id/i.test(String(target)))
      throw Errors.conflict('CITIZEN_ID_EXISTS', 'CCCD này đã được dùng cho một hồ sơ khách khác');
    throw Errors.conflict('CONFLICT', 'Tên đăng nhập đã tồn tại. Hãy chọn tên khác');
  }
  throw e;
}

export const toCustomerDto = (c: Row) => ({
  id: c.id,
  displayName: c.displayName,
  phone: c.phone,
  citizenIdMasked: maskCitizenId(c.citizenId),
  isSimulated: c.isSimulated,
  hasPortalAccount: c.userId !== null,
  account: c.user ? { username: c.user.username, status: c.user.status } : null,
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
    private readonly passwords: PasswordService,
  ) {}

  async list(q: string | undefined, page: number, limit: number) {
    const term = q ? likeLiteral(q) : undefined;
    const where: Prisma.CustomerWhereInput = term
      ? {
          OR: [
            { displayName: { contains: term, mode: 'insensitive' } },
            { phone: { contains: term } },
            { user: { is: { username: { contains: term, mode: 'insensitive' } } } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customer.count({ where }),
    ]);
    return { items: rows.map(toCustomerDto), total, page };
  }

  async get(id: string): Promise<CustomerDto> {
    const c = await this.prisma.customer.findUnique({ where: { id }, include: INCLUDE });
    if (!c) throw Errors.notFound('Không tìm thấy khách hàng');
    return toCustomerDto(c);
  }

  async getIdentity(id: string) {
    const c = await this.prisma.customer.findUnique({ where: { id }, select: { citizenId: true } });
    if (!c) throw Errors.notFound('Không tìm thấy khách hàng');
    return c;
  }

  async create(actorId: string, dto: CreateCustomerDto): Promise<CustomerDto> {
    if (dto.account && !dto.citizenId)
      throw Errors.unprocessable('CITIZEN_ID_REQUIRED', 'Cần nhập CCCD trước khi cấp tài khoản khách');
    const credentials = dto.account ? await this.prepareAccount(dto.account) : null;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = credentials ? await this.createCustomerUser(tx, actorId, credentials) : null;
        const c = await tx.customer.create({
          data: {
            displayName: dto.displayName,
            phone: dto.phone ?? null,
            citizenId: dto.citizenId ?? null,
            userId: user?.id,
            wallet: { create: {} },
          },
          include: INCLUDE,
        });
        await this.audit.log(
          {
            actorId,
            action: 'CUSTOMER_CREATED',
            entityType: 'customer',
            entityId: c.id,
            after: { displayName: c.displayName, phone: c.phone, userId: c.userId },
          },
          tx,
        );
        return toCustomerDto(c);
      });
    } catch (e) {
      customerConflict(e);
    }
  }

  async createAccount(
    actorId: string,
    customerId: string,
    dto: CreateCustomerAccountDto,
  ): Promise<CustomerDto> {
    const credentials = await this.prepareAccount(dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
        const customer = await tx.customer.findUnique({ where: { id: customerId } });
        if (!customer) throw Errors.notFound('Không tìm thấy khách hàng');
        if (customer.userId)
          throw Errors.conflict('CUSTOMER_ACCOUNT_EXISTS', 'Khách hàng đã có tài khoản đăng nhập');
        const citizenId = customer.citizenId ?? dto.citizenId;
        if (!citizenId)
          throw Errors.unprocessable('CITIZEN_ID_REQUIRED', 'Cần bổ sung CCCD trước khi cấp tài khoản khách');
        if (customer.citizenId && dto.citizenId && customer.citizenId !== dto.citizenId)
          throw Errors.conflict(
            'CITIZEN_ID_MISMATCH',
            'CCCD đã lưu khác số vừa nhập. Hãy cập nhật hồ sơ trước khi cấp tài khoản',
          );
        const user = await this.createCustomerUser(tx, actorId, credentials);
        const updated = await tx.customer.update({
          where: { id: customerId },
          data: { userId: user.id, citizenId },
          include: INCLUDE,
        });
        return toCustomerDto(updated);
      });
    } catch (e) {
      customerConflict(e);
    }
  }

  private async prepareAccount(dto: CreateCustomerAccountDto) {
    const violation = this.passwords.policyViolation(dto.password, dto.username);
    if (violation)
      throw Errors.unprocessable(
        'VALIDATION_FAILED',
        'Mật khẩu cần 10–128 ký tự và không chứa tên đăng nhập',
        [{ field: 'password', constraints: [violation] }],
      );
    return { username: dto.username, passwordHash: await this.passwords.hash(dto.password) };
  }

  private async createCustomerUser(
    tx: Prisma.TransactionClient,
    actorId: string,
    credentials: { username: string; passwordHash: string },
  ) {
    const role = await tx.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
    const user = await tx.user.create({ data: { ...credentials, roleId: role.id } });
    await this.audit.log(
      {
        actorId,
        action: 'USER_CREATED',
        entityType: 'user',
        entityId: user.id,
        after: { username: user.username, role: 'CUSTOMER' },
      },
      tx,
    );
    return user;
  }

  async update(actorId: string, id: string, dto: UpdateCustomerDto): Promise<CustomerDto> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${id}::uuid FOR UPDATE`;
        const before = await tx.customer.findUnique({ where: { id }, include: INCLUDE });
        if (!before) throw Errors.notFound('Không tìm thấy khách hàng');
        if (before.userId && dto.citizenId === null)
          throw Errors.unprocessable('CITIZEN_ID_REQUIRED', 'Không thể xóa CCCD của khách đã có tài khoản');
        const c = await tx.customer.update({ where: { id }, data: dto, include: INCLUDE });
        await this.audit.log(
          {
            actorId,
            action: 'CUSTOMER_UPDATED',
            entityType: 'customer',
            entityId: id,
            before: {
              displayName: before.displayName,
              phone: before.phone,
              identitySuffix: before.citizenId?.slice(-4) ?? null,
            },
            after: {
              displayName: c.displayName,
              phone: c.phone,
              identitySuffix: c.citizenId?.slice(-4) ?? null,
            },
          },
          tx,
        );
        return toCustomerDto(c);
      });
    } catch (e) {
      customerConflict(e);
    }
  }
}
