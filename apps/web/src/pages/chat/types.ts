export interface ChatMessage {
  id: string;
  sequence: string;
  content: string;
  senderName: string;
  senderKind: 'CUSTOMER' | 'STAFF';
  mine: boolean;
  createdAt: string;
}
export interface Conversation {
  sessionId: string;
  stationCode: string;
  customerName: string;
  status: string;
  online: boolean;
  canSend: boolean;
  startedAt: string;
  latestMessage?: ChatMessage | null;
  unreadCount?: number;
}
export interface ChatHistory {
  conversation: Conversation;
  items: ChatMessage[];
  hasMore: boolean;
}
export interface ClientState {
  sessionId: string;
  stationCode: string;
  customerName: string;
  status: string;
  attached: boolean;
  online: boolean;
  startedAt: string;
  activeSeconds: number;
  estimatedAmountVnd: number;
  pricePerHourVnd: number;
  walletBalanceVnd: number;
}
