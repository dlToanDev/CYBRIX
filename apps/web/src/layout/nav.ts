import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Camera,
  Cpu,
  Gamepad2,
  LayoutDashboard,
  Monitor,
  PlayCircle,
  Receipt,
  QrCode,
  MessageCircle,
  ShieldAlert,
  UserCheck,
  Users,
  UtensilsCrossed,
  ClipboardList,
  Megaphone,
  FlaskConical,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  permission?: string;
  icon: LucideIcon;
  description?: string;
}

/** Mục điều hướng; mục có permission chỉ hiện khi user có quyền (backend vẫn kiểm tra). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, description: 'Chỉ số & hoạt động' },
  { to: '/floor', label: 'Sơ đồ phòng máy', permission: 'stations.read', icon: Gamepad2, description: 'Quản lý máy & ghế' },
  { to: '/sessions', label: 'Phiên chơi', permission: 'sessions.read', icon: PlayCircle, description: 'Theo dõi phiên' },
  { to: '/qr-payments', label: 'Thanh toán QR', permission: 'payments.confirm', icon: QrCode, description: 'Chuyển khoản & đối soát' },
  { to: '/chat', label: 'Tin nhắn', permission: 'chat.manage', icon: MessageCircle, description: 'Hỗ trợ máy khách' },
  { to: '/orders', label: 'Đơn gọi món', permission: 'orders.manage', icon: ClipboardList, description: 'Nhận đơn & giao món' },
  { to: '/menu', label: 'Menu dịch vụ', permission: 'menu.manage', icon: UtensilsCrossed, description: 'Đồ ăn & nước uống' },
  { to: '/announcements', label: 'Thông báo ưu đãi', permission: 'announcements.manage', icon: Megaphone, description: 'Nội dung & lịch hiển thị' },
  { to: '/customers', label: 'Khách hàng', permission: 'customers.read', icon: Users, description: 'Hội viên & nạp ví' },
  { to: '/stations', label: 'Máy trạm', permission: 'stations.read', icon: Monitor, description: 'Cấu hình thiết bị' },
  { to: '/pricing', label: 'Bảng giá', permission: 'pricing.read', icon: Receipt, description: 'Biểu phí theo giờ' },
  { to: '/users', label: 'Người dùng', permission: 'users.read', icon: UserCheck, description: 'Nhân viên & phân quyền' },
  { to: '/security', label: 'Security', permission: 'events.read', icon: ShieldAlert, description: 'Cảnh báo & sự kiện' },
  { to: '/cameras', label: 'Camera', permission: 'cameras.manage', icon: Camera, description: 'AI Vision & ROI' },
  { to: '/automation', label: 'Tự động hóa', permission: 'automation.read', icon: Cpu, description: 'Tác vụ tự động' },
  { to: '/analytics', label: 'Analytics', permission: 'analytics.read', icon: BarChart3, description: 'Báo cáo & thống kê' },
  { to: '/analytics/experiments', label: 'Biểu đồ thực nghiệm', permission: 'analytics.read', icon: FlaskConical, description: 'EDA & thử nghiệm thuật toán' },
];
