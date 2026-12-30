/// <reference types="vite/client" />

export type TransactionType = 'INCOME' | 'EXPENSE';

export type CurrencyCode = 'TWD' | 'USD' | 'JPY' | 'EUR';

export type ForeignCurrencyCode = 'USD' | 'JPY' | 'EUR';

export type StockMarket = 'TW' | 'US';

export type DataMode = 'private' | 'demo';

export type PageId =
  | 'dashboard'
  | 'accounts'
  | 'transactions'
  | 'investments'
  | 'currencies'
  | 'installments'
  | 'budgets'
  | 'goals'
  | 'reports'
  | 'settings';

export interface BankAccount {
  id: string;
  userId: string;
  name: string;
  balance: number;
  bankName: string;
  color: string;
  isDemo?: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string; // YYYY-MM-DD
  note: string;
  isDemo?: boolean;
}

export interface Budget {
  id: string;
  userId: string;
  category: string;
  limit: number;
  period: string; // e.g., '2026-12'
  isDemo?: boolean;
}

export interface FinancialGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  color: string;
  isDemo?: boolean;
}

export interface StockTrade {
  id: string;
  userId: string;
  symbol: string;       // e.g., '2330', '0050', 'MU'
  name: string;         // e.g., '台積電', '元大台灣50', '美光'
  market: StockMarket;  // 'TW' | 'US'
  currency: 'TWD' | 'USD';
  date: string;         // YYYY-MM-DD
  shares: number;
  unitPrice: number;    // 原幣單價
  note?: string;
  isDemo?: boolean;
}

export interface StockHolding {
  symbol: string;
  name: string;
  market: StockMarket;
  currency: 'TWD' | 'USD';
  totalShares: number;
  averageCost: number;        // 原幣均價
  totalCostOriginal: number;  // 原幣總成本
  totalCostTwd: number;       // 換算 TWD 總成本
  currentPrice: number;       // 手動設定現價（原幣）
  marketValueOriginal: number;
  marketValueTwd: number;
  unrealizedPnlOriginal: number;
  unrealizedPnlTwd: number;
  unrealizedPnlPercent: number;
  trades: StockTrade[];
}

export interface ForeignCurrencyAsset {
  id: string;
  userId: string;
  currency: ForeignCurrencyCode;
  amount: number;
  note?: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface InstallmentPlan {
  id: string;
  userId: string;
  name: string;
  totalAmount: number;      // 總金額（含本金）
  totalTerms: number;       // 總期數
  paidTerms: number;        // 已繳期數
  monthlyPayment: number;   // 每期金額
  annualInterestRate: number; // 年利率 %（0 表示零利率）
  startDate: string;        // YYYY-MM-DD
  note?: string;
  isDemo?: boolean;
}

export interface MarketSettings {
  fxRates: Record<ForeignCurrencyCode, number>; // 1 外幣兌換多少 TWD
  stockPrices: Record<string, number>;          // symbol -> 手動現價（原幣）
  updatedAt: string;
  sourceNote: string;
}

export interface WorkspaceData {
  accounts: BankAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  stockTrades: StockTrade[];
  fxAssets: ForeignCurrencyAsset[];
  installments: InstallmentPlan[];
  marketSettings: MarketSettings;
  updatedAt: string;
}

export interface SharedDemoDocument {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  title: string;
  description: string;
  isDemo: true;
  allowedViewers: string[];
  updatedAt: string;
  snapshot: WorkspaceData;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
  provider?: 'firebase' | 'local';
}

export interface NetWorthSummary {
  bankTotalTwd: number;
  stockCostTwd: number;
  stockValueTwd: number;
  stockUnrealizedPnlTwd: number;
  fxTotalTwd: number;
  totalAssetsTwd: number;
  totalLiabilitiesTwd: number;
  netWorthTwd: number;
  goalsAllocatedTwd: number; // 僅作追蹤，不重複計入總資產
}
