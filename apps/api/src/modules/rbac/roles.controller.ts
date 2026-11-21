import { Controller, Get } from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('users.read')
  async list() {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { code: 'asc' },
    });
    return roles.map((r) => ({ code: r.code, name: r.name, permissions: r.permissions.map((p) => p.permission.code).sort() }));
  }
}
