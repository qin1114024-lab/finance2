import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  X,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { MarketSettings, StockMarket, StockTrade } from '../types';
import { CHART_COLORS } from '../constants';
import {
  calculateStockHoldings,
  formatMoney,
  generateId,
  getTodayString,
} from '../utils/finance';

interface InvestmentsProps {
  stockTrades: StockTrade[];
  setStockTrades: React.Dispatch<React.SetStateAction<StockTrade[]>>;
  marketSettings: MarketSettings;
  setMarketSettings: React.Dispatch<React.SetStateAction<MarketSettings>>;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const Investments: React.FC<InvestmentsProps> = ({
  stockTrades,
  setStockTrades,
  marketSettings,
  setMarketSettings,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expandedSymbol, setExpandedSymbol] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    symbol: '',
    name: '',
    market: 'TW' as StockMarket,
    date: getTodayString(),
    shares: '',
    unitPrice: '',
    note: '',
  });

  const holdings = useMemo(
    () => calculateStockHoldings(stockTrades, marketSettings),
    [stockTrades, marketSettings]
  );

  const totalCostTwd = holdings.reduce((sum, h) => sum + h.totalCostTwd, 0);
  const totalValueTwd = holdings.reduce((sum, h) => sum + h.marketValueTwd, 0);
  const totalPnlTwd = totalValueTwd - totalCostTwd;
  const totalPnlPct = totalCostTwd > 0 ? (totalPnlTwd / totalCostTwd) * 100 : 0;

  const pieData = holdings.map((h) => ({
    name: `${h.symbol} ${h.name}`,
    value: Math.round(h.marketValueTwd),
  }));

  const barData = holdings.map((h) => ({
    name: h.symbol,
    投入成本: Math.round(h.totalCostTwd),
    目前市值: Math.round(h.marketValueTwd),
  }));

  const handlePriceChange = (symbol: string, rawVal: string) => {
    if (isReadOnly) return;
    const price = parseFloat(rawVal);
    if (!Number.isFinite(price) || price < 0) return;
    setMarketSettings((prev) => ({
      ...prev,
      stockPrices: {
        ...prev.stockPrices,
        [symbol]: price,
      },
      updatedAt: getTodayString(),
    }));
  };

  const handleAddTrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const shares = parseFloat(formData.shares);
    const unitPrice = parseFloat(formData.unitPrice);
    const symbol = formData.symbol.trim().toUpperCase();
    if (!symbol || !Number.isFinite(shares) || shares <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      alert('請填寫有效的股票代號、股數與單價。');
      return;
    }

    const currency = formData.market === 'US' ? 'USD' : 'TWD';
    const newTrade: StockTrade = {
      id: generateId('stk'),
      userId: currentUserId,
      symbol,
      name: formData.name.trim() || symbol,
      market: formData.market,
      currency,
      date: formData.date,
      shares,
      unitPrice,
      note: formData.note.trim(),
      isDemo: isDemoMode,
    };

    setStockTrades((prev) => [...prev, newTrade]);

    // 若尚未有此股票參考價，預設帶入本次買入價
    if (marketSettings.stockPrices[symbol] === undefined) {
      setMarketSettings((prev) => ({
        ...prev,
        stockPrices: { ...prev.stockPrices, [symbol]: unitPrice },
        updatedAt: getTodayString(),
      }));
    }
    setIsModalOpen(false);
    setFormData({
      symbol: '',
      name: '',
      market: 'TW',
      date: getTodayString(),
      shares: '',
      unitPrice: '',
      note: '',
    });
  };

  const handleDeleteTrade = (tradeId: string) => {
    if (isReadOnly) return;
    if (confirm('確定要刪除此筆買入明細嗎？平均成本與總股數將自動重新計算。')) {
      setStockTrades((prev) => prev.filter((t) => t.id !== tradeId));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">股票投資管理（台股 / 美股）</h2>
          <p className="text-slate-500 text-sm mt-0.5">
            支援多次買入自動加權計算平均成本、總股數與未實現損益
          </p>
        </div>
        {!isReadOnly && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-100 self-start sm:self-auto"
          >
            <Plus size={18} /> 新增買入紀錄
          </button>
        )}
      </header>

      {/* 非即時行情明確標示 */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
        <AlertCircle size={17} className="shrink-0 mt-0.5 text-amber-600" />
        <div>
          <p className="font-bold">非即時行情聲明（手動參考價模式）</p>
          <p className="mt-0.5">
            本系統不依賴付費報價 API。所有股票現價皆為<strong>手動設定之參考價</strong>，美股換算台幣匯率採用外幣模組設定之參考匯率（目前 1 USD ={' '}
            <strong className="tabular-nums">{marketSettings.fxRates.USD}</strong> TWD）。更新日期：{marketSettings.updatedAt}。
          </p>
        </div>
      </div>

      {/* 彙總 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">總投入成本（換算 TWD）</p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {formatMoney(totalCostTwd)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">目前總市值（換算 TWD）</p>
          <p className="text-2xl font-black text-indigo-600 mt-1 tabular-nums">
            {formatMoney(totalValueTwd)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-500">未實現總損益（TWD）</p>
            {totalPnlTwd >= 0 ? (
              <TrendingUp size={18} className="text-emerald-600" />
            ) : (
              <TrendingDown size={18} className="text-rose-600" />
            )}
          </div>
          <p
            className={`text-2xl font-black mt-1 tabular-nums ${
              totalPnlTwd >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {totalPnlTwd >= 0 ? '+' : ''}
            {formatMoney(totalPnlTwd)}{' '}
            <span className="text-sm font-bold">
              ({totalPnlPct >= 0 ? '+' : ''}
              {totalPnlPct.toFixed(2)}%)
            </span>
          </p>
        </div>
      </div>

      {/* 持股彙總與現價手動調整 */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">持股彙總表（點擊列展開各筆買入明細）</h3>
          <span className="text-xs text-slate-400">共 {holdings.length} 檔標的</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs font-bold">
              <tr>
                <th className="px-4 py-3">標的 / 市場</th>
                <th className="px-4 py-3 text-right">持股數量</th>
                <th className="px-4 py-3 text-right">平均成本 (原幣)</th>
                <th className="px-4 py-3 text-right">手動現價 (非即時)</th>
                <th className="px-4 py-3 text-right">市值 (TWD)</th>
                <th className="px-4 py-3 text-right">未實現損益 (TWD)</th>
                <th className="px-4 py-3 text-center">明細</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holdings.map((h) => {
                const isExpanded = expandedSymbol === h.symbol;
                return (
                  <React.Fragment key={h.symbol}>
                    <tr className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              h.market === 'TW'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-violet-100 text-violet-700'
                            }`}
                          >
                            {h.market === 'TW' ? '台股' : '美股'}
                          </span>
                          <div>
                            <p className="font-black text-slate-900">{h.symbol}</p>
                            <p className="text-xs text-slate-500">{h.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                        {h.totalShares.toLocaleString()} 股
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {formatMoney(h.averageCost, h.currency, 2)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          總成本 {formatMoney(h.totalCostOriginal, h.currency, 0)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <span className="text-[11px] text-slate-400">{h.currency}</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            disabled={isReadOnly}
                            value={h.currentPrice}
                            onChange={(e) => handlePriceChange(h.symbol, e.target.value)}
                            className="w-24 text-right px-2 py-1 border border-slate-200 rounded-lg text-sm font-bold tabular-nums focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                            aria-label={`${h.symbol} 手動現價`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        <p>{formatMoney(h.marketValueTwd)}</p>
                        {h.currency === 'USD' && (
                          <p className="text-[11px] text-slate-400 font-normal">
                            {formatMoney(h.marketValueOriginal, 'USD', 0)}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap ${
                          h.unrealizedPnlTwd >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        <p>
                          {h.unrealizedPnlTwd >= 0 ? '+' : ''}
                          {formatMoney(h.unrealizedPnlTwd)}
                        </p>
                        <p className="text-[11px]">
                          {h.unrealizedPnlPercent >= 0 ? '+' : ''}
                          {h.unrealizedPnlPercent.toFixed(2)}%
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <button
                          onClick={() => setExpandedSymbol(isExpanded ? null : h.symbol)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                          aria-label="展開買入明細"
                        >
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={7} className="px-6 py-4">
                          <p className="text-xs font-bold text-slate-600 mb-2">
                            {h.symbol} {h.name} — 買入批次回顧（共 {h.trades.length} 筆）
                          </p>
                          <div className="space-y-1.5">
                            {h.trades.map((trade) => (
                              <div
                                key={trade.id}
                                className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200/70 text-xs"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="font-mono font-semibold text-slate-500">
                                    {trade.date}
                                  </span>
                                  <span className="font-bold text-slate-900 tabular-nums">
                                    買入 {trade.shares.toLocaleString()} 股 @{' '}
                                    {formatMoney(trade.unitPrice, trade.currency, 2)}
                                  </span>
                                  <span className="text-slate-500 tabular-nums">
                                    （小計 {formatMoney(trade.shares * trade.unitPrice, trade.currency, 0)}）
                                  </span>
                                  {trade.note && (
                                    <span className="text-slate-400 italic">{trade.note}</span>
                                  )}
                                  {trade.isDemo && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                                      範例
                                    </span>
                                  )}
                                </div>
                                {!isReadOnly && (
                                  <button
                                    onClick={() => handleDeleteTrade(trade.id)}
                                    className="text-slate-400 hover:text-rose-600 p-1"
                                    aria-label="刪除交易"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {holdings.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-slate-400 text-sm">
                    尚無任何股票持股紀錄
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 投資資產配置圖表 */}
      {holdings.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <PieChartIcon size={18} className="text-indigo-600" /> 投資資產配置圖（市值 TWD）
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4">投入成本 vs 目前市值（TWD）</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 10000)}萬`} />
                  <Tooltip formatter={(value: number | string) => formatMoney(Number(value))} />
                  <Legend />
                  <Bar dataKey="投入成本" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="目前市值" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* 新增買入 Modal */}
      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg">新增股票買入紀錄</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddTrade} className="p-6 space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, market: 'TW' })}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold ${
                    formData.market === 'TW' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  台股 (TWD)
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, market: 'US' })}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold ${
                    formData.market === 'US' ? 'bg-white text-violet-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  美股 (USD)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">股票代號</label>
                  <input
                    type="text"
                    required
                    placeholder={formData.market === 'TW' ? '2330' : 'MU'}
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm uppercase"
                    value={formData.symbol}
                    onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">股票名稱</label>
                  <input
                    type="text"
                    required
                    placeholder={formData.market === 'TW' ? '台積電' : '美光'}
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">買入日期</label>
                <input
                  type="date"
                  required
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">買入股數</label>
                  <input
                    type="number"
                    required
                    step="any"
                    min="0.0001"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.shares}
                    onChange={(e) => setFormData({ ...formData, shares: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    買入單價 ({formData.market === 'TW' ? 'TWD' : 'USD'})
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    min="0.01"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.unitPrice}
                    onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">備註（選填）</label>
                <input
                  type="text"
                  placeholder="例如：定期定額、加碼買進"
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-md"
              >
                儲存買入紀錄
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Investments;
