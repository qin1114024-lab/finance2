import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X, CreditCard, Calculator, CheckCircle2 } from 'lucide-react';
import { InstallmentPlan } from '../types';
import {
  calculateInstallmentDetails,
  calculateMonthlyInstallmentPayment,
  formatMoney,
  generateId,
  getTodayString,
} from '../utils/finance';

interface InstallmentsProps {
  installments: InstallmentPlan[];
  setInstallments: React.Dispatch<React.SetStateAction<InstallmentPlan[]>>;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const Installments: React.FC<InstallmentsProps> = ({
  installments,
  setInstallments,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    totalAmount: '',
    totalTerms: '12',
    paidTerms: '0',
    annualInterestRate: '0',
    startDate: getTodayString(),
    note: '',
  });

  // 試算工具狀態
  const [simAmount, setSimAmount] = useState('60000');
  const [simTerms, setSimTerms] = useState('12');
  const [simRate, setSimRate] = useState('0');

  const simResult = useMemo(
    () =>
      calculateMonthlyInstallmentPayment(
        parseFloat(simAmount) || 0,
        parseInt(simTerms, 10) || 0,
        parseFloat(simRate) || 0
      ),
    [simAmount, simTerms, simRate]
  );

  const totalRemainingLiability = installments.reduce(
    (sum, p) => sum + calculateInstallmentDetails(p).remainingAmount,
    0
  );
  const totalMonthlyBurden = installments
    .filter((p) => !calculateInstallmentDetails(p).isCompleted)
    .reduce((sum, p) => sum + p.monthlyPayment, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const totalAmount = parseFloat(formData.totalAmount);
    const totalTerms = parseInt(formData.totalTerms, 10);
    const paidTerms = Math.min(Math.max(0, parseInt(formData.paidTerms, 10) || 0), totalTerms);
    const annualInterestRate = Math.max(0, parseFloat(formData.annualInterestRate) || 0);

    if (!Number.isFinite(totalAmount) || totalAmount <= 0 || !Number.isFinite(totalTerms) || totalTerms <= 0) {
      alert('請輸入有效的總金額與期數。');
      return;
    }

    const { monthlyPayment } = calculateMonthlyInstallmentPayment(
      totalAmount,
      totalTerms,
      annualInterestRate
    );

    const newPlan: InstallmentPlan = {
      id: generateId('inst'),
      userId: currentUserId,
      name: formData.name.trim(),
      totalAmount,
      totalTerms,
      paidTerms,
      monthlyPayment,
      annualInterestRate,
      startDate: formData.startDate,
      note: formData.note.trim(),
      isDemo: isDemoMode,
    };

    setInstallments((prev) => [...prev, newPlan]);
    setIsModalOpen(false);
    setFormData({
      name: '',
      totalAmount: '',
      totalTerms: '12',
      paidTerms: '0',
      annualInterestRate: '0',
      startDate: getTodayString(),
      note: '',
    });
  };

  const handlePayOneTerm = (plan: InstallmentPlan) => {
    if (isReadOnly) return;
    if (plan.paidTerms >= plan.totalTerms) return;
    setInstallments((prev) =>
      prev.map((item) =>
        item.id === plan.id ? { ...item, paidTerms: Math.min(item.totalTerms, item.paidTerms + 1) } : item
      )
    );
  };

  const handleDelete = (id: string) => {
    if (isReadOnly) return;
    if (confirm('確定要刪除此筆分期付款紀錄嗎？')) {
      setInstallments((prev) => prev.filter((item) => item.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">分期付款與負債管理</h2>
          <p className="text-slate-500 text-sm mt-0.5">
            追蹤總金額、期數、每期金額與剩餘負債，並提供本息分期試算
          </p>
        </div>
        {!isReadOnly && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-100 self-start sm:self-auto"
          >
            <Plus size={18} /> 新增分期專案
          </button>
        )}
      </header>

      {/* 彙總 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-rose-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">剩餘總負債（計入資產總覽）</p>
          <p className="text-3xl font-black text-rose-600 mt-1 tabular-nums">
            {formatMoney(totalRemainingLiability)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">每月應繳合計（進行中分期）</p>
          <p className="text-3xl font-black text-slate-900 mt-1 tabular-nums">
            {formatMoney(totalMonthlyBurden)}
          </p>
        </div>
      </div>

      {/* 分期清單 */}
      {installments.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {installments.map((plan) => {
            const detail = calculateInstallmentDetails(plan);
            return (
              <div
                key={plan.id}
                className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                      <CreditCard size={18} className="text-indigo-600 shrink-0" />
                      <span>{plan.name}</span>
                      {plan.isDemo && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                          範例
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      起始日：{plan.startDate} · 年利率：{plan.annualInterestRate}%
                    </p>
                  </div>
                  {!isReadOnly && (
                    <button
                      onClick={() => handleDelete(plan.id)}
                      className="text-slate-300 hover:text-rose-600 p-1"
                      aria-label="刪除分期"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl">
                  <div>
                    <p className="text-slate-500">總金額</p>
                    <p className="font-black text-slate-900 tabular-nums mt-0.5">
                      {formatMoney(plan.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">期數進度</p>
                    <p className="font-black text-slate-900 tabular-nums mt-0.5">
                      {detail.paidTerms} / {plan.totalTerms} 期
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">每期金額</p>
                    <p className="font-black text-indigo-700 tabular-nums mt-0.5">
                      {formatMoney(plan.monthlyPayment)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">剩餘負債</p>
                    <p className="font-black text-rose-600 tabular-nums mt-0.5">
                      {formatMoney(detail.remainingAmount)}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">
                      已繳 {formatMoney(detail.paidAmount)}（剩餘 {detail.remainingTerms} 期）
                    </span>
                    <span className="font-bold text-indigo-600 tabular-nums">
                      {detail.progressPercent.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        detail.isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${Math.min(100, detail.progressPercent)}%` }}
                    />
                  </div>
                </div>

                {detail.isCompleted ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">
                    <CheckCircle2 size={16} /> 已全數繳清
                  </div>
                ) : (
                  !isReadOnly && (
                    <button
                      onClick={() => handlePayOneTerm(plan)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      標記已繳交 1 期（剩餘 {detail.remainingTerms - 1} 期）
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-400">
          <CreditCard size={36} className="mx-auto mb-3 opacity-40" />
          <p className="font-semibold text-slate-600">目前無進行中的分期付款</p>
        </div>
      )}

      {/* 分期付款試算工具 */}
      <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Calculator size={18} className="text-indigo-600" /> 分期付款試算工具（支援 0% 零利率與本息平均攤還）
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">分期本金 (TWD)</label>
            <input
              type="number"
              min="0"
              value={simAmount}
              onChange={(e) => setSimAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">分期期數（月）</label>
            <input
              type="number"
              min="1"
              max="360"
              value={simTerms}
              onChange={(e) => setSimTerms(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">年利率 (%)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={simRate}
              onChange={(e) => setSimRate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 text-center">
          <div>
            <p className="text-xs font-semibold text-slate-600">試算每期應繳</p>
            <p className="text-2xl font-black text-indigo-700 mt-0.5 tabular-nums">
              {formatMoney(simResult.monthlyPayment)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">預估總利息</p>
            <p className="text-2xl font-black text-amber-700 mt-0.5 tabular-nums">
              {formatMoney(simResult.totalInterest)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">預估總還款金額</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5 tabular-nums">
              {formatMoney(simResult.totalPayment)}
            </p>
          </div>
        </div>
      </section>

      {/* 新增分期 Modal */}
      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg">新增分期付款專案</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">專案名稱</label>
                <input
                  type="text"
                  required
                  placeholder="例如：iPhone 12 期分期"
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">總金額 (TWD)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.totalAmount}
                    onChange={(e) => setFormData({ ...formData, totalAmount: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">總期數（月）</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.totalTerms}
                    onChange={(e) => setFormData({ ...formData, totalTerms: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">已繳期數</label>
                  <input
                    type="number"
                    min="0"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.paidTerms}
                    onChange={(e) => setFormData({ ...formData, paidTerms: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">年利率 (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    value={formData.annualInterestRate}
                    onChange={(e) => setFormData({ ...formData, annualInterestRate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">起始日期</label>
                <input
                  type="date"
                  required
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-md"
              >
                儲存分期專案
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Installments;
