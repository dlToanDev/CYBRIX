import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { ChangeRoleDto, CreateUserDto, PageQueryDto, UpdateUserDto } from './users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('users.read')
  list(@Query() q: PageQueryDto) {
    return this.users.list(q.page, q.limit);
  }

  @Post()
  @RequirePermissions('users.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: CreateUserDto) {
    return this.users.create(actor.id, dto);
  }

  @Patch(':id')
  @RequirePermissions('users.manage')
  update(@Param('id', UuidParam) id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Patch(':id/role')
  @RequirePermissions('roles.manage')
  changeRole(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: ChangeRoleDto) {
    return this.users.changeRole(actor.id, id, dto.roleCode);
  }

  @Post(':id/lock')
  @HttpCode(200)
  @RequirePermissions('users.manage')
  lock(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.users.setLocked(actor.id, id, true);
  }

  @Post(':id/unlock')
  @HttpCode(200)
  @RequirePermissions('users.manage')
  unlock(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.users.setLocked(actor.id, id, false);
  }
}
