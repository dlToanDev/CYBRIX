import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { SessionStore } from '../auth/session.store';
import { CreateUserDto, UpdateUserDto } from './users.dto';

export interface UserDto {
  id: string;
  username: string;
  email: string | null;
  role: string;
  status: 'ACTIVE' | 'LOCKED';
  createdAt: Date;
}

type UserWithRole = Prisma.UserGetPayload<{ include: { role: true } }>;
const toDto = (u: UserWithRole): UserDto => ({
  id: u.id,
  username: u.username,
  email: u.email,
  role: u.role.code,
  status: u.status,
  createdAt: u.createdAt,
});

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionStore,
    private readonly audit: AuditService,
  ) {}

  async list(page: number, limit: number): Promise<{ items: UserDto[]; total: number; page: number }> {
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({ include: { role: true }, orderBy: { createdAt: 'asc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.user.count(),
    ]);
    return { items: rows.map(toDto), total, page };
  }

  async create(actorId: string, dto: CreateUserDto): Promise<UserDto> {
    const violation = this.passwords.policyViolation(dto.password, dto.username);
    if (violation) {
      throw Errors.unprocessable('VALIDATION_FAILED', 'Mật khẩu không đạt chính sách', [{ field: 'password', constraints: [violation] }]);
    }
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: dto.roleCode } });
    const passwordHash = await this.passwords.hash(dto.password);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const u = await tx.user.create({
          data: { username: dto.username, email: dto.email ?? null, passwordHash, roleId: role.id },
          include: { role: true },
        });
        await this.audit.log(
          { actorId, action: 'USER_CREATED', entityType: 'user', entityId: u.id, after: { username: u.username, role: role.code } },
          tx,
        );
        return toDto(u);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('CONFLICT', 'Tên đăng nhập hoặc email đã tồn tại');
      throw e;
    }
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserDto> {
    await this.findOrThrow(id);
    try {
      const u = await this.prisma.user.update({ where: { id }, data: { email: dto.email }, include: { role: true } });
      return toDto(u);
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('CONFLICT', 'Email đã tồn tại');
      throw e;
    }
  }

  async changeRole(actorId: string, id: string, roleCode: string): Promise<UserDto> {
    if (actorId === id) throw Errors.conflict('CONFLICT', 'Không thể tự thay đổi vai trò của chính mình');
    const before = await this.findOrThrow(id);
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id }, data: { roleId: role.id }, include: { role: true } });
      await this.sessions.revokeAllForUser(id, undefined, tx);
      await this.audit.log(
        { actorId, action: 'ROLE_CHANGED', entityType: 'user', entityId: id, before: { role: before.role.code }, after: { role: role.code } },
        tx,
      );
      return toDto(u);
    });
  }

  async setLocked(actorId: string, id: string, locked: boolean): Promise<UserDto> {
    if (locked && actorId === id) throw Errors.conflict('CONFLICT', 'Không thể tự khóa tài khoản của chính mình');
    const before = await this.findOrThrow(id);
    return this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id },
        data: locked ? { status: 'LOCKED' } : { status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null },
        include: { role: true },
      });
      if (locked) await this.sessions.revokeAllForUser(id, undefined, tx);
      await this.audit.log(
        {
          actorId,
          action: locked ? 'USER_LOCKED' : 'USER_UNLOCKED',
          entityType: 'user',
          entityId: id,
          before: { status: before.status },
          after: { status: u.status },
        },
        tx,
      );
      return toDto(u);
    });
  }

  private async findOrThrow(id: string): Promise<UserWithRole> {
    const u = await this.prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!u) throw Errors.notFound('Không tìm thấy tài khoản');
    return u;
  }
}
