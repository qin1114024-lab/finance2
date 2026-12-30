import React, { useMemo, useState } from 'react';
import { Coins, ArrowLeftRight, AlertCircle } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { CurrencyCode, ForeignCurrencyAsset, ForeignCurrencyCode, MarketSettings } from '../types';
import { CURRENCY_META } from '../constants';
import { calculateFxTotalTwd, formatMoney, getTodayString } from '../utils/finance';

interface CurrenciesProps {
  fxAssets: ForeignCurrencyAsset[];
  setFxAssets: React.Dispatch<React.SetStateAction<ForeignCurrencyAsset[]>>;
  marketSettings: MarketSettings;
  setMarketSettings: React.Dispatch<React.SetStateAction<MarketSettings>>;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const SUPPORTED_FX: ForeignCurrencyCode[] = ['USD', 'JPY', 'EUR'];

const Currencies: React.FC<CurrenciesProps> = ({
  fxAssets,
  setFxAssets,
  marketSettings,
  setMarketSettings,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  // 匯率換算工具狀態
  const [calcAmount, setCalcAmount] = useState('1000');
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('TWD');

  const getAssetAmount = (code: ForeignCurrencyCode) =>
    fxAssets.find((a) => a.currency === code)?.amount ?? 0;

  const totalTwd = useMemo(
    () => calculateFxTotalTwd(fxAssets, marketSettings.fxRates),
    [fxAssets, marketSettings.fxRates]
  );

  const pieData = SUPPORTED_FX.map((code) => ({
    name: CURRENCY_META[code].name,
    value: Math.round(getAssetAmount(code) * (marketSettings.fxRates[code] || 0)),
    color: CURRENCY_META[code].color,
  })).filter((d) => d.value > 0);

  const handleAmountChange = (code: ForeignCurrencyCode, raw: string) => {
    if (isReadOnly) return;
    const val = raw === '' ? 0 : parseFloat(raw);
    if (!Number.isFinite(val) || val < 0) return;

    setFxAssets((prev) => {
      const existing = prev.find((a) => a.currency === code);
      if (existing) {
        return prev.map((a) =>
          a.currency === code ? { ...a, amount: val, updatedAt: getTodayString() } : a
        );
      }
      return [
        ...prev,
        {
          id: isDemoMode ? `demo-fx-${code.toLowerCase()}` : `fx-${code.toLowerCase()}`,
          userId: currentUserId,
          currency: code,
          amount: val,
          updatedAt: getTodayString(),
          isDemo: isDemoMode,
        },
      ];
    });
  };

  const handleRateChange = (code: ForeignCurrencyCode, raw: string) => {
    if (isReadOnly) return;
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val <= 0) return;
    setMarketSettings((prev) => ({
      ...prev,
      fxRates: {
        ...prev.fxRates,
        [code]: val,
      },
      updatedAt: getTodayString(),
    }));
  };

  // 換算計算（先轉 TWD 再轉目標幣別）
  const convertedResult = useMemo(() => {
    const amt = parseFloat(calcAmount);
    if (!Number.isFinite(amt) || amt < 0) return 0;
    const fromToTwd = fromCurrency === 'TWD' ? 1 : marketSettings.fxRates[fromCurrency] || 0;
    const toToTwd = toCurrency === 'TWD' ? 1 : marketSettings.fxRates[toCurrency] || 1;
    if (toToTwd === 0) return 0;
    return (amt * fromToTwd) / toToTwd;
  }, [calcAmount, fromCurrency, toCurrency, marketSettings.fxRates]);

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-black text-slate-900">外幣資產管理與匯率換算</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          支援 USD、JPY、EUR 獨立追蹤，並自動換算為新台幣 (TWD) 併入資產總覽
        </p>
      </header>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
        <AlertCircle size={17} className="shrink-0 mt-0.5 text-amber-600" />
        <div>
          <p className="font-bold">非即時匯率聲明（手動設定參考匯率）</p>
          <p className="mt-0.5">
            本系統不依賴付費外匯 API。下方匯率為<strong>手動設定之參考匯率</strong>（更新日期：{marketSettings.updatedAt}），修改後將同步套用至美股市值換算與資產總覽。
          </p>
        </div>
      </div>

      {/* 總市值卡 */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-3xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/15 rounded-2xl">
            <Coins size={28} />
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-100">外幣資產總市值（換算 TWD）</p>
            <p className="text-3xl font-black tabular-nums mt-0.5">{formatMoney(totalTwd)}</p>
          </div>
        </div>
        <span className="text-xs bg-white/15 px-3 py-1.5 rounded-full font-semibold self-start sm:self-auto">
          獨立計算，不與台幣帳戶重複加總
        </span>
      </div>

      {/* 三大外幣卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {SUPPORTED_FX.map((code) => {
          const meta = CURRENCY_META[code];
          const amount = getAssetAmount(code);
          const rate = marketSettings.fxRates[code] || 0;
          const twdValue = amount * rate;

          return (
            <div key={code} className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{meta.flag}</span>
                  <div>
                    <h3 className="font-black text-slate-900">{code}</h3>
                    <p className="text-xs text-slate-500">{meta.name}</p>
                  </div>
                </div>
                {isDemoMode && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                    範例
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">持有金額 ({code})</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={isReadOnly}
                  value={amount}
                  onChange={(e) => handleAmountChange(code, e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-black text-lg tabular-nums focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  參考匯率（1 {code} → TWD，非即時）
                </label>
                <input
                  type="number"
                  min="0.0001"
                  step="0.001"
                  disabled={isReadOnly}
                  value={rate}
                  onChange={(e) => handleRateChange(code, e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">折合新台幣</span>
                <span className="text-lg font-black text-emerald-700 tabular-nums">
                  {formatMoney(twdValue)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 匯率換算工具 + 外幣配置圖 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <ArrowLeftRight size={18} className="text-indigo-600" /> 匯率換算工具（採用目前手動匯率）
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">輸入金額</label>
              <input
                type="number"
                min="0"
                step="any"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-lg tabular-nums focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
                className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 font-bold text-sm"
              >
                <option value="TWD">TWD 新台幣</option>
                <option value="USD">USD 美元</option>
                <option value="JPY">JPY 日圓</option>
                <option value="EUR">EUR 歐元</option>
              </select>

              <button
                type="button"
                onClick={swapCurrencies}
                className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700"
                aria-label="交換幣別"
              >
                <ArrowLeftRight size={18} />
              </button>

              <select
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
                className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 font-bold text-sm"
              >
                <option value="TWD">TWD 新台幣</option>
                <option value="USD">USD 美元</option>
                <option value="JPY">JPY 日圓</option>
                <option value="EUR">EUR 歐元</option>
              </select>
            </div>

            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 text-center">
              <p className="text-xs font-semibold text-slate-500">換算結果（非即時行情）</p>
              <p className="text-3xl font-black text-indigo-700 mt-1 tabular-nums">
                {formatMoney(convertedResult, toCurrency, toCurrency === 'JPY' || toCurrency === 'TWD' ? 0 : 2)}
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-900 mb-3">外幣資產幣別配置（TWD 換算）</h3>
          {pieData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number | string) => formatMoney(Number(val))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-12">
              目前外幣部位為 0
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Currencies;
