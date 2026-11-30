import type { MenuCategory, ServiceOrderStatus } from '@cyberguard/shared-contracts';

export type { MenuCategory, ServiceOrderStatus };
export interface MenuItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: MenuCategory;
  priceVnd: number;
  available: boolean;
  active: boolean;
  version: number;
  imageUrl: string | null;
}
export interface ServiceOrder {
  id: string;
  code: string;
  number: number;
  sessionId: string;
  customerName: string;
  stationCode: string;
  status: ServiceOrderStatus;
  note: string;
  cancellationReason: string | null;
  totalVnd: number;
  paidAt: string | null;
  paymentStatus: 'PAID' | 'UNPAID' | 'VOID';
  version: number;
  createdAt: string;
  items: { id: string; menuItemId: string; name: string; unitPriceVnd: number; quantity: number }[];
}
export const CATEGORY_LABEL: Record<MenuCategory, string> = {
  FOOD: 'Đồ ăn',
  DRINK: 'Nước uống',
  OTHER: 'Khác',
};
export const ORDER_LABEL: Record<ServiceOrderStatus, string> = {
  PENDING: 'Chờ quầy nhận',
  CONFIRMED: 'Đã nhận đơn',
  PREPARING: 'Đang chuẩn bị',
  READY: 'Sẵn sàng giao',
  SERVED: 'Đã giao món',
  CANCELLED: 'Đã hủy',
};
export const NEXT_STATUS: Partial<Record<ServiceOrderStatus, { status: ServiceOrderStatus; label: string }>> =
  {
    PENDING: { status: 'CONFIRMED', label: 'Nhận đơn' },
    CONFIRMED: { status: 'PREPARING', label: 'Bắt đầu chuẩn bị' },
    PREPARING: { status: 'READY', label: 'Sẵn sàng giao' },
    READY: { status: 'SERVED', label: 'Đã giao món' },
  };
