import React, { useMemo, useState } from 'react';
import {
  PieChart as RePieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { Sparkles, Loader2, RefreshCw, PieChart as PieIcon, TrendingUp, Layers } from 'lucide-react';
import {
  BankAccount,
  Budget,
  FinancialGoal,
  ForeignCurrencyAsset,
  InstallmentPlan,
  MarketSettings,
  StockTrade,
  Transaction,
  TransactionType,
} from '../types';
import { CHART_COLORS } from '../constants';
import { calculateNetWorth, formatMoney } from '../utils/finance';
import { getFinancialAdvice } from '../geminiService';

interface ReportsProps {
  transactions: Transaction[];
  accounts: BankAccount[];
  budgets: Budget[];
  goals: FinancialGoal[];
  stockTrades: StockTrade[];
  fxAssets: ForeignCurrencyAsset[];
  installments: InstallmentPlan[];
  marketSettings: MarketSettings;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
}

const Reports: React.FC<ReportsProps> = ({
  transactions,
  accounts,
  budgets,
  goals,
  stockTrades,
  fxAssets,
  installments,
  marketSettings,
  selectedMonth,
  setSelectedMonth,
}) => {
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [pieType, setPieType] = useState<TransactionType>('EXPENSE');
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const scopedTransactions = useMemo(
    () =>
      scope === 'month'
        ? transactions.filter((t) => t.date.startsWith(selectedMonth))
        : transactions,
    [transactions, scope, selectedMonth]
  );

  const totalIncome = scopedTransactions
    .filter((t) => t.type === 'INCOME')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = scopedTransactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((sum, t) => sum + t.amount, 0);

  // 分類圓餅圖資料
  const categoryData = useMemo(() => {
    const grouped = scopedTransactions
      .filter((t) => t.type === pieType)
      .reduce<Record<string, number>>((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + t.amount;
        return acc;
      }, {});
    return (Object.entries(grouped) as [string, number][])
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [scopedTransactions, pieType]);

  // 收支趨勢圖資料（單月模式顯示當月逐日累計，全期間模式顯示各月份收支）
  const trendData = useMemo(() => {
    if (scope === 'month') {
      const map = new Map<string, { label: string; 收入: number; 支出: number }>();
      scopedTransactions
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .forEach((t) => {
          const day = t.date.slice(5); // MM-DD
          const cur = map.get(day) || { label: day, 收入: 0, 支出: 0 };
          if (t.type === 'INCOME') cur.收入 += t.amount;
          else cur.支出 += t.amount;
          map.set(day, cur);
        });
      let cumulative = 0;
      return Array.from(map.values()).map((item) => {
        cumulative += item.收入 - item.支出;
        return { ...item, 累計結餘: cumulative };
      });
    }

    const monthMap = new Map<string, { label: string; 收入: number; 支出: number }>();
    transactions
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((t) => {
        const m = t.date.slice(0, 7);
        const cur = monthMap.get(m) || { label: m, 收入: 0, 支出: 0 };
        if (t.type === 'INCOME') cur.收入 += t.amount;
        else cur.支出 += t.amount;
        monthMap.set(m, cur);
      });
    return Array.from(monthMap.values()).map((item) => ({
      ...item,
      累計結餘: item.收入 - item.支出,
    }));
  }, [scope, scopedTransactions, transactions]);

  // 投資與總資產配置圖
  const netWorth = useMemo(
    () => calculateNetWorth(accounts, stockTrades, fxAssets, installments, goals, marketSettings),
    [accounts, stockTrades, fxAssets, installments, goals, marketSettings]
  );

  const assetPieData = [
    { name: '銀行現金 (TWD)', value: Math.max(0, Math.round(netWorth.bankTotalTwd)) },
    { name: '股票投資 (TWD)', value: Math.max(0, Math.round(netWorth.stockValueTwd)) },
    { name: '外幣資產 (TWD)', value: Math.max(0, Math.round(netWorth.fxTotalTwd)) },
  ].filter((d) => d.value > 0);

  const fetchAdvice = async () => {
    setIsAiLoading(true);
    try {
      const report = await getFinancialAdvice({
        transactions,
        accounts,
        budgets,
        goals,
        stockTrades,
        fxAssets,
        installments,
        marketSettings,
        selectedMonth,
      });
      setAiAdvice(report);
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">收支統計報表與智慧分析</h2>
          <p className="text-slate-500 text-sm mt-0.5">
            分類圓餅圖、收支趨勢圖、資產配置圖與免 API 金鑰財務診斷
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => setScope('month')}
              className={`px-3 py-1.5 rounded-lg ${
                scope === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              指定月份
            </button>
            <button
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg ${
                scope === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              全部期間
            </button>
          </div>
          {scope === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 font-bold text-sm"
            />
          )}
        </div>
      </header>

      {/* 統計摘要 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">總收入</p>
          <p className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
            +{formatMoney(totalIncome)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">總支出</p>
          <p className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            −{formatMoney(totalExpense)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">淨收支結餘</p>
          <p
            className={`text-2xl font-black mt-1 tabular-nums ${
              totalIncome - totalExpense >= 0 ? 'text-indigo-700' : 'text-rose-600'
            }`}
          >
            {totalIncome - totalExpense >= 0 ? '+' : ''}
            {formatMoney(totalIncome - totalExpense)}
          </p>
        </div>
      </div>

      {/* 圖表區 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 收支分類圓餅圖 */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <PieIcon size={18} className="text-indigo-600" /> 收支分類圓餅圖
            </h3>
            <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-bold">
              <button
                onClick={() => setPieType('EXPENSE')}
                className={`px-2.5 py-1 rounded-md ${
                  pieType === 'EXPENSE' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                支出
              </button>
              <button
                onClick={() => setPieType('INCOME')}
                className={`px-2.5 py-1 rounded-md ${
                  pieType === 'INCOME' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                收入
              </button>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <ReTooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                </RePieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              此期間無相關{pieType === 'EXPENSE' ? '支出' : '收入'}資料
            </div>
          )}
        </section>

        {/* 資產配置圖 */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Layers size={18} className="text-emerald-600" /> 整體資產配置圖（換算 TWD）
          </h3>
          {assetPieData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={assetPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {assetPieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={['#3b82f6', '#6366f1', '#10b981'][idx % 3]} />
                    ))}
                  </Pie>
                  <ReTooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                </RePieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              尚無資產配置數據
            </div>
          )}
        </section>
      </div>

      {/* 收支趨勢圖 */}
      <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
          <TrendingUp size={18} className="text-blue-600" />{' '}
          {scope === 'month' ? `${selectedMonth} 逐日收支趨勢圖` : '各月份收支對比圖'}
        </h3>
        {trendData.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <ReTooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                  <Bar dataKey="收入" fill="#10b981" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="支出" fill="#f43f5e" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <ReTooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="累計結餘"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="h-56 flex items-center justify-center text-sm text-slate-400">
            尚無趨勢資料可供繪製
          </div>
        )}
      </section>

      {/* 內建智慧財務診斷（零付費 API、不暴露金鑰） */}
      <section className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-1 shadow-xl">
        <div className="bg-white p-6 md:p-8 rounded-[22px]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                <Sparkles size={26} />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900">智慧財務診斷引擎</h3>
                <p className="text-slate-500 text-xs mt-0.5">
                  採用本機規則分析收支、預算、股票、外幣與負債（無須付費 API，不暴露任何金鑰）
                </p>
              </div>
            </div>
            <button
              onClick={fetchAdvice}
              disabled={isAiLoading}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md disabled:opacity-50"
            >
              {isAiLoading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
              立即產生診斷報告
            </button>
          </div>

          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/70 min-h-[160px]">
            {aiAdvice ? (
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 leading-relaxed">
                {aiAdvice}
              </pre>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400 text-sm">
                <Sparkles size={32} className="mb-2 opacity-30" />
                <p>點擊右上角按鈕，立即根據目前資料產生個人化財務健檢報告</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Reports;
