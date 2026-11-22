export interface NavItem {
  to: string;
  label: string;
  permission?: string;
}

/** Mục điều hướng; mục có permission chỉ hiện khi user có quyền (backend vẫn kiểm tra). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Tổng quan' },
  { to: '/floor', label: 'Sơ đồ phòng máy', permission: 'stations.read' },
  { to: '/sessions', label: 'Phiên chơi', permission: 'sessions.read' },
  { to: '/customers', label: 'Khách hàng', permission: 'customers.read' },
  { to: '/stations', label: 'Máy trạm', permission: 'stations.read' },
  { to: '/pricing', label: 'Bảng giá', permission: 'pricing.read' },
  { to: '/users', label: 'Người dùng', permission: 'users.read' },
  { to: '/security', label: 'Security', permission: 'events.read' },
  { to: '/cameras', label: 'Camera', permission: 'cameras.manage' },
  { to: '/automation', label: 'Tự động hóa', permission: 'automation.read' },
  { to: '/analytics', label: 'Analytics', permission: 'analytics.read' },
];
