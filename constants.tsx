import React from 'react';
import {
  Utensils, Car, ShoppingBag, Coffee, Home,
  HeartPulse, GraduationCap, Zap, DollarSign,
  Briefcase, TrendingUp, HelpCircle
} from 'lucide-react';
import { ForeignCurrencyCode, MarketSettings, TransactionType } from './types';

export interface CategoryMeta {
  id: string;
  name: string;
  type: TransactionType;
  icon: React.ReactNode;
  color: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'food', name: '飲食', type: 'EXPENSE', icon: <Utensils className="w-4 h-4" />, color: '#f97316' },
  { id: 'transport', name: '交通', type: 'EXPENSE', icon: <Car className="w-4 h-4" />, color: '#3b82f6' },
  { id: 'shopping', name: '購物', type: 'EXPENSE', icon: <ShoppingBag className="w-4 h-4" />, color: '#ec4899' },
  { id: 'entertainment', name: '娛樂', type: 'EXPENSE', icon: <Coffee className="w-4 h-4" />, color: '#8b5cf6' },
  { id: 'housing', name: '居住', type: 'EXPENSE', icon: <Home className="w-4 h-4" />, color: '#0ea5e9' },
  { id: 'medical', name: '醫療', type: 'EXPENSE', icon: <HeartPulse className="w-4 h-4" />, color: '#ef4444' },
  { id: 'education', name: '教育', type: 'EXPENSE', icon: <GraduationCap className="w-4 h-4" />, color: '#14b8a6' },
  { id: 'utilities', name: '雜支', type: 'EXPENSE', icon: <Zap className="w-4 h-4" />, color: '#64748b' },
  { id: 'salary', name: '薪資', type: 'INCOME', icon: <DollarSign className="w-4 h-4" />, color: '#10b981' },
  { id: 'bonus', name: '獎金', type: 'INCOME', icon: <Briefcase className="w-4 h-4" />, color: '#059669' },
  { id: 'investment', name: '投資回報', type: 'INCOME', icon: <TrendingUp className="w-4 h-4" />, color: '#6366f1' },
  { id: 'other', name: '其他', type: 'INCOME', icon: <HelpCircle className="w-4 h-4" />, color: '#94a3b8' },
];

export const ACCOUNT_COLORS = [
  'bg-blue-500',
  'bg-emerald-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-indigo-500',
];

export const GOAL_COLORS = [
  'bg-indigo-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-rose-500',
  'bg-violet-600',
];

export const CHART_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f43f5e',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#6366f1',
  '#14b8a6',
  '#64748b',
];

export const PROFESSOR_EMAIL = 'willy117@gmail.com';
export const SHARED_DEMO_DOC_ID = 'final-project-demo';
export const DEMO_DEFAULT_MONTH = '2026-12';

export const CURRENCY_META: Record<ForeignCurrencyCode, { name: string; symbol: string; flag: string; color: string }> = {
  USD: { name: '美元 (USD)', symbol: '$', flag: '🇺🇸', color: '#3b82f6' },
  JPY: { name: '日圓 (JPY)', symbol: '¥', flag: '🇯🇵', color: '#f43f5e' },
  EUR: { name: '歐元 (EUR)', symbol: '€', flag: '🇪🇺', color: '#8b5cf6' },
};

export const DEFAULT_MARKET_SETTINGS: MarketSettings = {
  fxRates: {
    USD: 32.5,
    JPY: 0.215,
    EUR: 34.8,
  },
  stockPrices: {
    '2330': 2200,
    '0050': 95,
    MU: 750,
  },
  updatedAt: '2026-12-30',
  sourceNote: '非即時行情：此為手動設定之參考數值，可於投資／外幣頁面自行調整。',
};
