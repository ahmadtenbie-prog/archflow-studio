export type AdminPeriod = 'today' | '7d' | '30d' | 'all';
export type VoucherStatus = 'active' | 'redeemed' | 'revoked' | 'expired';

export interface AdminEngineUsageRow {
  id: 'flux-3-klein' | 'flux-3' | 'nano-banana-pro';
  name: string;
  generations: number;
  creditsSpent: number;
  apiCostUsd: number;
}

export interface AdminVoucherItem {
  id: string;
  code: string;
  packageId: string;
  packageName: string;
  creditsAmount: number;
  priceUsd: number;
  status: VoucherStatus;
  redeemedByEmail: string | null;
  redeemedAt: string | null;
  expiresAt: string | null;
  batchNote: string;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  fullName: string;
  email: string;
  creditsBalance: number;
  promptExtractorUsed: number;
  promptExtractorLimit: number;
  isSuspended: boolean;
  createdAt: string;
}

export interface AdminEngineConfig {
  id: 'flux-3-klein' | 'flux-3' | 'nano-banana-pro';
  displayName: string;
  creditCost: number;
  apiCostUsd: number;
  isActive: boolean;
}

export interface AdminResolutionMultipliers {
  '1K': number;
  '2K': number;
  '4K': number;
}
