import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Target,
  AlertTriangle,
  ChevronRight,
  Plus,
  FlaskConical,
  Coins,
  CreditCard,
  Scale,
  Info,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import {
  BankAccount,
  Budget,
  DataMode,
  FinancialGoal,
  ForeignCurrencyAsset,
  InstallmentPlan,
  MarketSettings,
  PageId,
  StockTrade,
  Transaction,
} from '../types';
import { calculateNetWorth, formatMoney } from '../utils/finance';

interface DashboardProps {
  accounts: BankAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  stockTrades: StockTrade[];
  fxAssets: ForeignCurrencyAsset[];
  installments: InstallmentPlan[];
  marketSettings: MarketSettings;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  dataMode: DataMode;
  isReadOnly: boolean;
  onLoadDemo: () => void;
  setCurrentPage: (page: PageId) => void;
}

const ALLOC_COLORS = ['#3b82f6', '#6366f1', '#10b981'];

const Dashboard: React.FC<DashboardProps> = ({
  accounts,
  transactions,
  budgets,
  goals,
  stockTrades,
  fxAssets,
  installments,
  marketSettings,
  selectedMonth,
  setSelectedMonth,
  dataMode,
  isReadOnly,
  onLoadDemo,
  setCurrentPage,
}) => {
  const netWorth = useMemo(
    () => calculateNetWorth(accounts, stockTrades, fxAssets, installments, goals, marketSettings),
    [accounts, stockTrades, fxAssets, installments, goals, marketSettings]
  );

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const monthlyIncome = monthTransactions
    .filter((t) => t.type === 'INCOME')
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyExpense = monthTransactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyNet = monthlyIncome - monthlyExpense;

  const budgetWarnings = useMemo(() => {
    return budgets
      .filter((b) => !b.period || b.period === selectedMonth)
      .map((b) => {
        const spent = monthTransactions
          .filter((t) => t.type === 'EXPENSE' && t.category === b.category)
          .reduce((sum, t) => sum + t.amount, 0);
        const percent = b.limit > 0 ? (spent / b.limit) * 100 : 0;
        return { ...b, spent, percent };
      })
      .filter((b) => b.percent >= 80)
      .sort((a, b) => b.percent - a.percent);
  }, [budgets, monthTransactions, selectedMonth]);

  const assetAllocationData = [
    { name: '銀行現金 (TWD)', value: Math.max(0, netWorth.bankTotalTwd) },
    { name: '股票投資 (換算 TWD)', value: Math.max(0, Math.round(netWorth.stockValueTwd)) },
    { name: '外幣資產 (換算 TWD)', value: Math.max(0, Math.round(netWorth.fxTotalTwd)) },
  ].filter((item) => item.value > 0);

  const hasAnyData =
    accounts.length > 0 ||
    transactions.length > 0 ||
    stockTrades.length > 0 ||
    fxAssets.some((a) => a.amount > 0);

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">資產總覽儀表板</h2>
          <p className="text-slate-500 text-sm mt-0.5">
            {dataMode === 'demo'
              ? '目前顯示：2026 期末展示範例資料（獨立沙盒）'
              : '目前顯示：您的個人私人財務資料'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm">
            <span className="text-slate-500 text-xs font-semibold">檢視月份</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="font-bold text-slate-900 focus:outline-none text-sm"
            />
          </div>
          {dataMode === 'private' && (
            <button
              onClick={onLoadDemo}
              className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors"
            >
              <FlaskConical size={16} /> 載入展示範例
            </button>
          )}
          {!isReadOnly && (
            <button
              onClick={() => setCurrentPage('transactions')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md shadow-indigo-100 flex items-center gap-1.5 transition-colors"
            >
              <Plus size={16} /> 快速記帳
            </button>
          )}
        </div>
      </header>

      {/* 私人資料空白時引導載入獨立示範資料 */}
      {!hasAnyData && dataMode === 'private' && (
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
          <div>
            <h3 className="text-lg font-black">尚未建立您的私人財務資料</h3>
            <p className="text-indigo-100 text-sm mt-1">
              您可以開始新增銀行帳戶與記帳，或一鍵開啟獨立的「2026 期末展示範例資料」體驗完整報表（絕不會覆蓋您的私人空間）。
            </p>
          </div>
          <button
            onClick={onLoadDemo}
            className="bg-white text-indigo-700 hover:bg-indigo-50 px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shrink-0 transition-colors"
          >
            <FlaskConical size={17} /> 一鍵載入展示範例
          </button>
        </div>
      )}

      {/* 核心資產負債 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">總資產（換算 TWD）</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Wallet size={18} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {formatMoney(netWorth.totalAssetsTwd)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">銀行現金 + 股票市值 + 外幣換算</p>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">總負債（分期剩餘）</span>
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <CreditCard size={18} />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-600 tabular-nums">
            {formatMoney(netWorth.totalLiabilitiesTwd)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">進行中分期 {installments.length} 筆</p>
        </div>

        <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-5 rounded-2xl shadow-md text-white">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-indigo-100">淨資產（資產 − 負債）</span>
            <div className="p-2 bg-white/15 rounded-xl">
              <Scale size={18} />
            </div>
          </div>
          <div className="text-2xl font-black tabular-nums">{formatMoney(netWorth.netWorthTwd)}</div>
          <p className="text-[11px] text-indigo-100/90 mt-1.5">已排除重複計算項目</p>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">{selectedMonth} 收支結餘</span>
            <div
              className={`p-2 rounded-xl ${
                monthlyNet >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
              }`}
            >
              {monthlyNet >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
            </div>
          </div>
          <div
            className={`text-2xl font-black tabular-nums ${
              monthlyNet >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {monthlyNet >= 0 ? '+' : ''}
            {formatMoney(monthlyNet)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
            收 {formatMoney(monthlyIncome)} ／ 支 {formatMoney(monthlyExpense)}
          </p>
        </div>
      </div>

      {/* 資產組成明細與防重複計算說明 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Info size={18} className="text-indigo-600" /> 資產負債組成與防重複計算說明
            </h3>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              股價／匯率非即時行情
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <button
              onClick={() => setCurrentPage('accounts')}
              className="text-left p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-blue-50/50 transition-colors"
            >
              <div className="flex justify-between items-center text-slate-500 text-xs font-semibold">
                <span>1. 銀行／現金帳戶 (TWD)</span>
                <ChevronRight size={14} />
              </div>
              <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
                {formatMoney(netWorth.bankTotalTwd)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">僅計台幣帳戶餘額，不含股票與外幣。</p>
            </button>

            <button
              onClick={() => setCurrentPage('investments')}
              className="text-left p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-indigo-50/50 transition-colors"
            >
              <div className="flex justify-between items-center text-slate-500 text-xs font-semibold">
                <span>2. 股票投資市值（換算 TWD）</span>
                <ChevronRight size={14} />
              </div>
              <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
                {formatMoney(netWorth.stockValueTwd)}
              </p>
              <p
                className={`text-[11px] mt-1 font-semibold tabular-nums ${
                  netWorth.stockUnrealizedPnlTwd >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                未實現損益：{netWorth.stockUnrealizedPnlTwd >= 0 ? '+' : ''}
                {formatMoney(netWorth.stockUnrealizedPnlTwd)}（手動參考價）
              </p>
            </button>

            <button
              onClick={() => setCurrentPage('currencies')}
              className="text-left p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-emerald-50/50 transition-colors"
            >
              <div className="flex justify-between items-center text-slate-500 text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <Coins size={13} /> 3. 外幣資產市值（換算 TWD）
                </span>
                <ChevronRight size={14} />
              </div>
              <p className="text-lg font-black text-slate-900 mt-1 tabular-nums">
                {formatMoney(netWorth.fxTotalTwd)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                USD / JPY / EUR 獨立列示，不重複併入銀行帳戶。
              </p>
            </button>

            <button
              onClick={() => setCurrentPage('installments')}
              className="text-left p-4 rounded-xl border border-rose-100 bg-rose-50/40 hover:bg-rose-50 transition-colors"
            >
              <div className="flex justify-between items-center text-rose-600 text-xs font-semibold">
                <span>4. 分期付款剩餘負債 (扣除)</span>
                <ChevronRight size={14} />
              </div>
              <p className="text-lg font-black text-rose-600 mt-1 tabular-nums">
                − {formatMoney(netWorth.totalLiabilitiesTwd)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">僅計未繳期數剩餘金額。</p>
            </button>
          </div>

          <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
            <strong>防重複計算原則：</strong>儲蓄目標已累積金額（目前追蹤{' '}
            <span className="font-bold tabular-nums">{formatMoney(netWorth.goalsAllocatedTwd)}</span>
            ）屬於虛擬專款目標進度，資金已存在於銀行／現金帳戶中，因此<strong>不重複計入總資產</strong>。
          </div>
        </section>

        {/* 資產配置圓餅圖 */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <h3 className="font-bold text-slate-900 mb-3">總資產配置比重</h3>
          {assetAllocationData.length > 0 ? (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={assetAllocationData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {assetAllocationData.map((entry, idx) => (
                        <Cell key={entry.name} fill={ALLOC_COLORS[idx % ALLOC_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2 text-xs">
                {assetAllocationData.map((item, idx) => {
                  const pct =
                    netWorth.totalAssetsTwd > 0 ? (item.value / netWorth.totalAssetsTwd) * 100 : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-600">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: ALLOC_COLORS[idx % ALLOC_COLORS.length] }}
                        />
                        {item.name}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-10">
              尚無資產數據
            </div>
          )}
        </section>
      </div>

      {/* 警示、目標與近期交易 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-500" /> {selectedMonth} 預算警示
              </h3>
              <button
                onClick={() => setCurrentPage('budgets')}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                管理
              </button>
            </div>
            {budgetWarnings.length > 0 ? (
              <div className="space-y-3.5">
                {budgetWarnings.map((b) => (
                  <div key={b.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700">
                        {b.category}
                        {b.percent > 100 && (
                          <span className="ml-1.5 text-rose-600 font-bold">超支</span>
                        )}
                      </span>
                      <span
                        className={`tabular-nums font-bold ${
                          b.percent > 100 ? 'text-rose-600' : 'text-amber-600'
                        }`}
                      >
                        {b.percent.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          b.percent > 100 ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(b.percent, 100)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      已支 {formatMoney(b.spent)} / 上限 {formatMoney(b.limit)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-2">本月無接近上限或超支項目。</p>
            )}
          </section>

          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Target size={18} className="text-indigo-600" /> 儲蓄目標進度
              </h3>
              <button
                onClick={() => setCurrentPage('goals')}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                管理
              </button>
            </div>
            {goals.length > 0 ? (
              <div className="space-y-3">
                {goals.slice(0, 4).map((g) => {
                  const pct = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
                  return (
                    <div key={g.id} className="p-3 bg-slate-50 rounded-xl">
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="font-semibold text-slate-800 truncate pr-2">{g.name}</span>
                        <span className="font-bold text-indigo-600 tabular-nums">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-600 h-full transition-all"
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-2">尚未設定儲蓄目標。</p>
            )}
          </section>
        </div>

        <section className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-lg text-slate-900">{selectedMonth} 收支明細（最近 8 筆）</h3>
            <button
              onClick={() => setCurrentPage('transactions')}
              className="text-sm font-semibold text-indigo-600 hover:underline flex items-center gap-0.5"
            >
              查看全部 <ChevronRight size={16} />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {[...monthTransactions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 8)
              .map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-3 hover:bg-slate-50/70 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 text-sm ${
                        t.type === 'INCOME'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {t.category[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        {t.category}
                        {t.isDemo && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            範例
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {t.date} · {t.note || '無備註'}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`font-bold text-sm tabular-nums shrink-0 pl-2 ${
                      t.type === 'INCOME' ? 'text-emerald-600' : 'text-slate-900'
                    }`}
                  >
                    {t.type === 'INCOME' ? '+' : '−'}
                    {formatMoney(t.amount)}
                  </div>
                </div>
              ))}
            {monthTransactions.length === 0 && (
              <div className="text-center py-14 text-slate-400 text-sm">
                {selectedMonth} 尚無收支紀錄
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
