declare module 'vietqr' {
  export const BANKS: { bin: string; shortName: string; name: string }[];
  export function generateQR(body: {
    acqId: string;
    accountNo: string;
    accountName: string;
    amount: number;
    addInfo: string;
  }): Promise<{ code: string; desc: string; data?: { qrCode: string; qrDataURL: string } }>;
}
