export interface BankQrSettings {
  enabled: boolean;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  version: number;
}
export interface QrTransfer {
  id: string;
  reference: string;
  kind: 'TOP_UP' | 'SESSION';
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  amountVnd: number;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  bankReference: string | null;
  customerName: string | null;
  stationCode: string | null;
  canPay: boolean;
  qrDataUrl?: string | null;
  createdAt: string;
  confirmedAt: string | null;
}
