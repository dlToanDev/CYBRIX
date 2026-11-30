import { Injectable } from '@nestjs/common';
import { Prisma, ServiceOrderStatus } from '@prisma/client';
import type { UserActor } from '../../common/actor';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { IdempotencyService } from '../../common/util/idempotency';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ClientService } from '../chat/client.service';
import { prepareMenuImage } from './menu-image';
import {
  CreateOrderDto,
  OrderQueryDto,
  OrderStatusDto,
  SaveMenuItemDto,
  UpdateMenuItemDto,
} from './orders.dto';

const withItems = { items: { orderBy: { id: 'asc' as const } } } as const;
const menuSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  category: true,
  priceVnd: true,
  available: true,
  active: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  imageKey: true,
} as const;
type MenuRow = Prisma.MenuItemGetPayload<{ select: typeof menuSelect }>;
const menuDto = ({ imageKey, ...item }: MenuRow) => ({
  ...item,
  imageUrl: imageKey ? `/api/v1/menu/${item.id}/image?v=${imageKey}` : null,
});
type Order = Prisma.ServiceOrderGetPayload<{ include: typeof withItems }>;
const dto = (o: Order) => ({
  ...o,
  code: `OD-${String(o.number).padStart(6, '0')}`,
  totalVnd: Number(o.totalVnd),
  createdAt: o.createdAt.toISOString(),
  updatedAt: o.updatedAt.toISOString(),
  paidAt: o.paidAt?.toISOString() ?? null,
  paymentStatus: o.status === 'CANCELLED' ? 'VOID' : o.paidAt ? 'PAID' : 'UNPAID',
  paymentMethod: o.paidAt ? 'CASH' : null,
});

const NEXT: Partial<Record<ServiceOrderStatus, ServiceOrderStatus>> = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly idem: IdempotencyService,
    private readonly client: ClientService,
  ) {}

  private scope(a: UserActor): Prisma.ServiceOrderWhereInput {
    if (a.permissions.has('orders.manage')) return {};
    if (a.role === 'CUSTOMER' && a.permissions.has('self.read'))
      return { session: { customer: { userId: a.id } } };
    throw Errors.forbidden();
  }

  private canViewMenu(a: UserActor) {
    if (
      !a.permissions.has('menu.manage') &&
      !a.permissions.has('orders.manage') &&
      !(a.role === 'CUSTOMER' && a.permissions.has('self.read'))
    )
      throw Errors.forbidden();
  }

  async menu(a: UserActor, includeInactive: boolean) {
    this.canViewMenu(a);
    if (includeInactive && !a.permissions.has('menu.manage')) throw Errors.forbidden();
    const items = await this.db.menuItem.findMany({
      where: includeInactive ? {} : { active: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      select: menuSelect,
    });
    return items.map(menuDto);
  }

  async image(a: UserActor, id: string) {
    this.canViewMenu(a);
    const item = await this.db.menuItem.findFirst({
      where: { id, ...(a.permissions.has('menu.manage') ? {} : { active: true }) },
      select: { imageData: true, imageKey: true },
    });
    if (!item?.imageData || !item.imageKey) throw Errors.notFound('Món chưa có ảnh');
    return { data: Buffer.from(item.imageData), etag: `"${item.imageKey}"` };
  }

  async saveMenu(a: UserActor, data: SaveMenuItemDto, id?: string) {
    const image = await prepareMenuImage(data.image);
    try {
      return await this.db.$transaction(async (tx) => {
        let before;
        if (id) {
          await tx.$queryRaw`SELECT id FROM menu_items WHERE id = ${id}::uuid FOR UPDATE`;
          before = await tx.menuItem.findUnique({ where: { id }, select: menuSelect });
          if (!before) throw Errors.notFound('Không tìm thấy món');
          if (before.version !== (data as UpdateMenuItemDto).version)
            throw Errors.conflict('MENU_CHANGED', 'Món đã được cập nhật. Hãy tải lại trước khi sửa.');
        }
        const values = {
          code: data.code,
          name: data.name,
          description: data.description,
          category: data.category,
          priceVnd: data.priceVnd,
          available: data.available,
          active: data.active,
          ...image,
        };
        const item = id
          ? await tx.menuItem.update({
              where: { id },
              data: { ...values, version: { increment: 1 } },
              select: menuSelect,
            })
          : await tx.menuItem.create({ data: values, select: menuSelect });
        await this.audit.log(
          {
            actorId: a.id,
            action: 'MENU_ITEM_CHANGED',
            entityType: 'menu_item',
            entityId: item.id,
            before: before ?? undefined,
            after: item,
          },
          tx,
        );
        return menuDto(item);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('MENU_CODE_EXISTS', 'Mã món đã tồn tại');
      throw e;
    }
  }

  async list(a: UserActor, q: OrderQueryDto) {
    const where: Prisma.ServiceOrderWhereInput = {
      AND: [
        this.scope(a),
        ...(q.unpaid === 'true' ? [{ paidAt: null, status: { not: 'CANCELLED' as const } }] : []),
        {
          status: q.status,
          sessionId: q.sessionId,
          ...(q.stationId ? { session: { stationId: q.stationId } } : {}),
          ...(q.q
            ? {
                OR: [
                  { stationCode: { contains: q.q, mode: 'insensitive' } },
                  { customerName: { contains: q.q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
      ],
    };
    const [rows, total] = await Promise.all([
      this.db.serviceOrder.findMany({
        where,
        include: withItems,
        orderBy: { number: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.db.serviceOrder.count({ where }),
    ]);
    return { items: rows.map(dto), total, page: q.page };
  }

  async pendingCount() {
    return { count: await this.db.serviceOrder.count({ where: { status: 'PENDING' } }) };
  }

  async get(a: UserActor, id: string) {
    const order = await this.db.serviceOrder.findFirst({
      where: { id, ...this.scope(a) },
      include: withItems,
    });
    if (!order) throw Errors.notFound('Không tìm thấy đơn gọi món');
    return dto(order);
  }

  async create(a: UserActor, key: string | undefined, data: CreateOrderDto) {
    this.client.assertCustomer(a);
    if (!a.permissions.has('self.read')) throw Errors.forbidden();
    const result = await this.idem.withIdempotency(`order:create:${a.id}`, key, data, async (tx) => {
      const binding = await tx.clientConnection.findUnique({ where: { authSessionId: a.sessionId } });
      if (!binding) throw Errors.conflict('CLIENT_NOT_CONNECTED', 'Đăng nhập vào máy trước khi gọi món');
      // Lock the gaming session as settlement does: a concurrent end cannot create a late order.
      await tx.$queryRaw`SELECT id FROM gaming_sessions WHERE id = ${binding.sessionId}::uuid FOR UPDATE`;
      const session = await tx.gamingSession.findUniqueOrThrow({
        where: { id: binding.sessionId },
        include: {
          station: true,
          customer: true,
          clientConnection: { include: { authSession: { include: { user: { include: { role: true } } } } } },
        },
      });
      if (session.customer?.userId !== a.id || session.clientConnection?.authSessionId !== a.sessionId)
        throw Errors.forbidden();
      if (session.status !== 'ACTIVE' || !this.client.online(session.clientConnection))
        throw Errors.conflict('CLIENT_NOT_CONNECTED', 'Máy đã ngắt kết nối hoặc phiên chơi đã kết thúc');
      const ids = data.items.map((i) => i.menuItemId).sort();
      await tx.$queryRaw(Prisma.sql`SELECT id FROM menu_items WHERE id IN
        (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))}) ORDER BY id FOR UPDATE`);
      const products = await tx.menuItem.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, priceVnd: true, active: true, available: true },
      });
      const lines = data.items.map((line) => {
        const item = products.find((p) => p.id === line.menuItemId);
        if (!item || !item.active || !item.available)
          throw Errors.conflict(
            'ITEM_UNAVAILABLE',
            `${item?.name ?? 'Món được chọn'} hiện không bán. Hãy cập nhật giỏ hàng.`,
          );
        if (item.priceVnd !== line.expectedPriceVnd)
          throw Errors.conflict(
            'MENU_PRICE_CHANGED',
            `Giá ${item.name} đã thay đổi. Hãy xóa món khỏi giỏ và thêm lại.`,
          );
        return { menuItemId: item.id, name: item.name, unitPriceVnd: item.priceVnd, quantity: line.quantity };
      });
      const totalVnd = lines.reduce((sum, line) => sum + line.unitPriceVnd * line.quantity, 0);
      const order = await tx.serviceOrder.create({
        data: {
          sessionId: session.id,
          stationCode: session.station.code,
          customerName: session.customer.displayName,
          note: data.note,
          totalVnd: BigInt(totalVnd),
          items: { create: lines },
        },
        include: withItems,
      });
      await this.audit.log(
        {
          actorId: a.id,
          action: 'ORDER_CREATED',
          entityType: 'service_order',
          entityId: order.id,
          metadata: { sessionId: session.id, totalVnd, itemCount: lines.length },
        },
        tx,
      );
      return { status: 201, body: dto(order) };
    });
    return result.body;
  }

  async changeStatus(a: UserActor, id: string, data: OrderStatusDto) {
    const scope = this.scope(a);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM service_orders WHERE id = ${id}::uuid FOR UPDATE`;
      const order = await tx.serviceOrder.findFirst({ where: { id, ...scope }, include: withItems });
      if (!order) throw Errors.notFound('Không tìm thấy đơn gọi món');
      const staff = a.permissions.has('orders.manage');
      if (!staff && (data.status !== 'CANCELLED' || order.status !== 'PENDING'))
        throw Errors.conflict('ORDER_CANNOT_CANCEL', 'Chỉ hủy được khi quầy chưa nhận đơn');
      if (data.version !== order.version)
        throw Errors.conflict(
          'ORDER_CHANGED',
          'Đơn đã được cập nhật. Hãy tải lại và kiểm tra trạng thái mới.',
        );
      const cancel = data.status === 'CANCELLED' && !['SERVED', 'CANCELLED'].includes(order.status);
      if (!cancel && NEXT[order.status] !== data.status)
        throw Errors.conflict('ORDER_STATUS_INVALID', 'Không thể chuyển sang trạng thái này');
      const updated = await tx.serviceOrder.update({
        where: { id },
        data: {
          status: data.status,
          cancellationReason: cancel ? data.reason || (staff ? 'Quầy hủy đơn' : 'Khách hủy đơn') : null,
          version: { increment: 1 },
        },
        include: withItems,
      });
      await this.audit.log(
        {
          actorId: a.id,
          action: 'ORDER_STATUS_CHANGED',
          entityType: 'service_order',
          entityId: id,
          before: { status: order.status },
          after: { status: updated.status },
        },
        tx,
      );
      return dto(updated);
    });
  }

  async confirmCash(a: UserActor, id: string, key: string | undefined) {
    const result = await this.idem.withIdempotency(`order:cash:${a.id}:${id}`, key, { id }, async (tx) => {
      await tx.$queryRaw`SELECT id FROM service_orders WHERE id = ${id}::uuid FOR UPDATE`;
      const order = await tx.serviceOrder.findUnique({ where: { id }, include: withItems });
      if (!order) throw Errors.notFound('Không tìm thấy đơn gọi món');
      if (order.paidAt) return { status: 200, body: dto(order) };
      if (order.status !== 'SERVED')
        throw Errors.conflict('ORDER_NOT_SERVED', 'Chỉ xác nhận thu tiền sau khi giao món');
      const updated = await tx.serviceOrder.update({
        where: { id },
        data: {
          paidAt: this.clock.now(),
          paidBy: a.id,
          version: { increment: 1 },
        },
        include: withItems,
      });
      await this.audit.log(
        {
          actorId: a.id,
          action: 'ORDER_PAYMENT_CONFIRMED',
          entityType: 'service_order',
          entityId: id,
          metadata: { totalVnd: Number(order.totalVnd), method: 'CASH' },
        },
        tx,
      );
      return { status: 200, body: dto(updated) };
    });
    return result.body;
  }
}
