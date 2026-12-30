import {
  BankAccount,
  CurrencyCode,
  FinancialGoal,
  ForeignCurrencyAsset,
  ForeignCurrencyCode,
  InstallmentPlan,
  MarketSettings,
  NetWorthSummary,
  StockHolding,
  StockTrade,
  Transaction,
} from '../types';
import { PROFESSOR_EMAIL } from '../constants';

export const generateId = (prefix = 'id'): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};

/**
 * 依電子郵件產生確定性的本機識別碼（僅用於未連接 Firebase 時的本機隔離模式），
 * 避免使用寫死如 'user-123' / 'user1' 的共用 ID。
 */
export const getLocalUidFromEmail = (email: string): string => {
  const normalized = email.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `local-${(hash >>> 0).toString(16)}`;
};

export const isProfessorEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return email.trim().toLowerCase() === PROFESSOR_EMAIL.toLowerCase();
};

export const getCurrentMonth = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

export const getTodayString = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const formatMoney = (
  amount: number,
  currency: CurrencyCode = 'TWD',
  maximumFractionDigits?: number
): string => {
  const digits =
    maximumFractionDigits !== undefined
      ? maximumFractionDigits
      : currency === 'TWD' || currency === 'JPY'
      ? 0
      : 2;

  const formatted = new Intl.NumberFormat('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(amount) ? amount : 0);

  const symbolMap: Record<CurrencyCode, string> = {
    TWD: 'NT$',
    USD: 'US$',
    JPY: '¥',
    EUR: '€',
  };
  return `${symbolMap[currency]} ${formatted}`;
};

/**
 * 計算股票持股彙總（支援台股 TWD、美股 USD、多次買入、加權平均成本與未實現損益）
 */
export const calculateStockHoldings = (
  trades: StockTrade[],
  marketSettings: MarketSettings
): StockHolding[] => {
  const grouped = new Map<string, StockTrade[]>();

  for (const trade of trades) {
    const key = trade.symbol.trim().toUpperCase();
    const list = grouped.get(key) || [];
    list.push(trade);
    grouped.set(key, list);
  }

  const holdings: StockHolding[] = [];
  grouped.forEach((symbolTrades, symbol) => {
    const sorted = [...symbolTrades].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    const totalShares = sorted.reduce((sum, t) => sum + t.shares, 0);
    const totalCostOriginal = sorted.reduce((sum, t) => sum + t.shares * t.unitPrice, 0);
    const averageCost = totalShares > 0 ? totalCostOriginal / totalShares : 0;

    const fxRate = latest.currency === 'USD' ? marketSettings.fxRates.USD || 1 : 1;
    const totalCostTwd = totalCostOriginal * fxRate;

    const manualPrice = marketSettings.stockPrices[symbol];
    const currentPrice =
      typeof manualPrice === 'number' && manualPrice >= 0 ? manualPrice : averageCost;

    const marketValueOriginal = totalShares * currentPrice;
    const marketValueTwd = marketValueOriginal * fxRate;
    const unrealizedPnlOriginal = marketValueOriginal - totalCostOriginal;
    const unrealizedPnlTwd = marketValueTwd - totalCostTwd;
    const unrealizedPnlPercent =
      totalCostOriginal > 0 ? (unrealizedPnlOriginal / totalCostOriginal) * 100 : 0;

    holdings.push({
      symbol,
      name: latest.name,
      market: latest.market,
      currency: latest.currency,
      totalShares,
      averageCost,
      totalCostOriginal,
      totalCostTwd,
      currentPrice,
      marketValueOriginal,
      marketValueTwd,
      unrealizedPnlOriginal,
      unrealizedPnlTwd,
      unrealizedPnlPercent,
      trades: sorted,
    });
  });

  return holdings.sort((a, b) => b.marketValueTwd - a.marketValueTwd);
};

/**
 * 計算外幣資產總市值（換算 TWD）
 */
export const calculateFxTotalTwd = (
  fxAssets: ForeignCurrencyAsset[],
  fxRates: Record<ForeignCurrencyCode, number>
): number => {
  return fxAssets.reduce((sum, asset) => {
    const rate = fxRates[asset.currency] || 0;
    return sum + asset.amount * rate;
  }, 0);
};

/**
 * 計算分期付款試算（支援 0% 零利率與本息平均攤還）
 */
export const calculateMonthlyInstallmentPayment = (
  principal: number,
  terms: number,
  annualInterestRate = 0
): { monthlyPayment: number; totalPayment: number; totalInterest: number } => {
  if (principal <= 0 || terms <= 0) {
    return { monthlyPayment: 0, totalPayment: 0, totalInterest: 0 };
  }
  const rate = Math.max(0, annualInterestRate);
  if (rate === 0) {
    const monthly = Math.round(principal / terms);
    return {
      monthlyPayment: monthly,
      totalPayment: principal,
      totalInterest: 0,
    };
  }
  const r = rate / 100 / 12;
  const pow = Math.pow(1 + r, terms);
  const monthlyPayment = Math.round((principal * r * pow) / (pow - 1));
  const totalPayment = monthlyPayment * terms;
  const totalInterest = Math.max(0, totalPayment - principal);
  return { monthlyPayment, totalPayment, totalInterest };
};

/**
 * 計算單筆分期付款剩餘資訊
 */
export const calculateInstallmentDetails = (plan: InstallmentPlan) => {
  const safePaid = Math.min(Math.max(0, plan.paidTerms), plan.totalTerms);
  const remainingTerms = Math.max(0, plan.totalTerms - safePaid);
  const estimatedTotal =
    plan.annualInterestRate > 0
      ? plan.monthlyPayment * plan.totalTerms
      : plan.totalAmount;
  const paidAmount =
    remainingTerms === 0
      ? estimatedTotal
      : Math.min(estimatedTotal, Math.round(plan.monthlyPayment * safePaid));
  const remainingAmount = Math.max(0, Math.round(estimatedTotal - paidAmount));
  const progressPercent = plan.totalTerms > 0 ? (safePaid / plan.totalTerms) * 100 : 0;

  return {
    paidTerms: safePaid,
    remainingTerms,
    estimatedTotal,
    paidAmount,
    remainingAmount,
    progressPercent,
    isCompleted: remainingTerms === 0,
  };
};

/**
 * 計算總資產、總負債與淨資產（避免重複計算）
 *
 * 計算規則：
 * - 銀行/現金帳戶餘額 (TWD)  → 計入總資產（不含股票、不含外幣）
 * - 股票投資市值 (換算 TWD)   → 計入總資產（以最新手動現價 × 股數計算）
 * - 外幣資產市值 (換算 TWD)   → 計入總資產（獨立外幣模組，不重複寫入銀行帳戶）
 * - 儲蓄目標進度              → 虛擬專款追蹤，不重複計入總資產
 * - 分期付款剩餘負債 (TWD)    → 計入總負債
 * - 淨資產 = 總資產 - 總負債
 */
export const calculateNetWorth = (
  accounts: BankAccount[],
  stockTrades: StockTrade[],
  fxAssets: ForeignCurrencyAsset[],
  installments: InstallmentPlan[],
  goals: FinancialGoal[],
  marketSettings: MarketSettings
): NetWorthSummary => {
  const bankTotalTwd = accounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);
  const holdings = calculateStockHoldings(stockTrades, marketSettings);
  const stockCostTwd = holdings.reduce((sum, h) => sum + h.totalCostTwd, 0);
  const stockValueTwd = holdings.reduce((sum, h) => sum + h.marketValueTwd, 0);
  const stockUnrealizedPnlTwd = stockValueTwd - stockCostTwd;
  const fxTotalTwd = calculateFxTotalTwd(fxAssets, marketSettings.fxRates);

  const totalAssetsTwd = bankTotalTwd + stockValueTwd + fxTotalTwd;
  const totalLiabilitiesTwd = installments.reduce(
    (sum, plan) => sum + calculateInstallmentDetails(plan).remainingAmount,
    0
  );
  const netWorthTwd = totalAssetsTwd - totalLiabilitiesTwd;
  const goalsAllocatedTwd = goals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0);

  return {
    bankTotalTwd,
    stockCostTwd,
    stockValueTwd,
    stockUnrealizedPnlTwd,
    fxTotalTwd,
    totalAssetsTwd,
    totalLiabilitiesTwd,
    netWorthTwd,
    goalsAllocatedTwd,
  };
};

/**
 * RFC-4180 安全 CSV 跳脫（防止逗號、引號、換行或試算表公式注入）
 */
const escapeCsvCell = (value: string | number): string => {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportTransactionsToCsv = (
  transactions: Transaction[],
  accounts: BankAccount[],
  filenamePrefix = '財務紀錄'
): void => {
  const headers = ['日期', '類型', '分類', '帳戶', '備註', '金額 (TWD)', '是否為範例資料'];
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

  const rows = sorted.map((t) => [
    t.date,
    t.type === 'INCOME' ? '收入' : '支出',
    t.category,
    accounts.find((a) => a.id === t.accountId)?.name || '未指定帳戶',
    t.note || '',
    t.type === 'INCOME' ? t.amount : -t.amount,
    t.isDemo ? '是' : '否',
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${getTodayString()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
