import React, { useState } from 'react';
import { Plus, Target, Trash2, X, Info, Pencil, PlusCircle, MinusCircle } from 'lucide-react';
import { BankAccount, FinancialGoal } from '../types';
import { GOAL_COLORS } from '../constants';
import { formatMoney, generateId, getTodayString } from '../utils/finance';

interface GoalsProps {
  goals: FinancialGoal[];
  setGoals: React.Dispatch<React.SetStateAction<FinancialGoal[]>>;
  accounts: BankAccount[];
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const Goals: React.FC<GoalsProps> = ({
  goals,
  setGoals,
  accounts,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [adjustGoal, setAdjustGoal] = useState<{ goal: FinancialGoal; mode: 'add' | 'sub' } | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    targetAmount: '',
    currentAmount: '0',
    deadline: getTodayString(),
    color: GOAL_COLORS[0],
  });

  const totalBankBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalGoalCurrent = goals.reduce((sum, g) => sum + g.currentAmount, 0);

  const openAdd = () => {
    setEditingGoal(null);
    setFormData({
      name: '',
      targetAmount: '',
      currentAmount: '0',
      deadline: getTodayString(),
      color: GOAL_COLORS[0],
    });
    setIsModalOpen(true);
  };

  const openEdit = (g: FinancialGoal) => {
    setEditingGoal(g);
    setFormData({
      name: g.name,
      targetAmount: String(g.targetAmount),
      currentAmount: String(g.currentAmount),
      deadline: g.deadline,
      color: g.color || GOAL_COLORS[0],
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const targetAmount = parseFloat(formData.targetAmount);
    const currentAmount = Math.max(0, parseFloat(formData.currentAmount) || 0);
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      alert('請輸入大於 0 的目標金額。');
      return;
    }

    const newGoal: FinancialGoal = {
      id: editingGoal ? editingGoal.id : generateId('goal'),
      userId: currentUserId,
      name: formData.name.trim(),
      targetAmount,
      currentAmount,
      deadline: formData.deadline,
      color: formData.color,
      isDemo: isDemoMode ? true : editingGoal?.isDemo,
    };

    if (editingGoal) {
      setGoals((prev) => prev.map((g) => (g.id === editingGoal.id ? newGoal : g)));
    } else {
      setGoals((prev) => [...prev, newGoal]);
    }
    setIsModalOpen(false);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustGoal || isReadOnly) return;
    const delta = parseFloat(adjustAmount);
    if (!Number.isFinite(delta) || delta <= 0) return;

    setGoals((prev) =>
      prev.map((item) => {
        if (item.id !== adjustGoal.goal.id) return item;
        const nextVal =
          adjustGoal.mode === 'add'
            ? item.currentAmount + delta
            : Math.max(0, item.currentAmount - delta);
        return { ...item, currentAmount: nextVal };
      })
    );
    setAdjustGoal(null);
    setAdjustAmount('');
  };

  const deleteGoal = (id: string) => {
    if (isReadOnly) return;
    if (confirm('確定刪除此儲蓄目標？')) {
      setGoals((prev) => prev.filter((g) => g.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">儲蓄目標與完成進度</h2>
          <p className="text-slate-500 text-sm mt-0.5">追蹤緊急預備金、旅遊基金與人生理財目標</p>
        </div>
        {!isReadOnly && (
          <button
            onClick={openAdd}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-100 self-start sm:self-auto"
          >
            <Plus size={18} /> 新增目標
          </button>
        )}
      </header>

      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-900">
        <Info size={16} className="shrink-0 mt-0.5 text-blue-600" />
        <p>
          <strong>防重複計算說明：</strong>儲蓄目標已累積金額（合計{' '}
          <strong className="tabular-nums">{formatMoney(totalGoalCurrent)}</strong>）僅用於專款進度追蹤。由於實際資金已存在於銀行／現金帳戶（目前{' '}
          <strong className="tabular-nums">{formatMoney(totalBankBalance)}</strong>），系統在資產總覽中<strong>不會重複計入總資產</strong>。
        </p>
      </div>

      {goals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.map((g) => {
            const percent = g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0;
            const remain = Math.max(0, g.targetAmount - g.currentAmount);
            return (
              <div
                key={g.id}
                className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4"
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                      <Target size={18} className="text-indigo-600 shrink-0" />
                      {g.name}
                      {g.isDemo && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                          範例
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">目標期限：{g.deadline}</p>
                  </div>
                  {!isReadOnly && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => openEdit(g)}
                        className="p-1.5 text-slate-300 hover:text-indigo-600"
                        aria-label="編輯目標"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => deleteGoal(g.id)}
                        className="p-1.5 text-slate-300 hover:text-rose-600"
                        aria-label="刪除目標"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2 tabular-nums">
                    <span className="text-slate-600 font-semibold">
                      已累積 {formatMoney(g.currentAmount)}
                    </span>
                    <span className="font-black text-indigo-700">{percent.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-700 ${g.color || 'bg-indigo-600'}`}
                      style={{ width: `${Math.min(percent, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-400 mt-1.5 tabular-nums">
                    <span>目標 {formatMoney(g.targetAmount)}</span>
                    <span>{remain === 0 ? '已達成目標！' : `尚差 ${formatMoney(remain)}`}</span>
                  </div>
                </div>

                {!isReadOnly && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => {
                        setAdjustGoal({ goal: g, mode: 'add' });
                        setAdjustAmount('');
                      }}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5"
                    >
                      <PlusCircle size={15} /> 記錄存入
                    </button>
                    <button
                      onClick={() => {
                        setAdjustGoal({ goal: g, mode: 'sub' });
                        setAdjustAmount('');
                      }}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5"
                    >
                      <MinusCircle size={15} /> 調整扣除
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-400 text-sm">
          尚未建立儲蓄目標
        </div>
      )}

      {/* 新增/編輯目標 Modal */}
      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-lg">{editingGoal ? '編輯儲蓄目標' : '建立儲蓄目標'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">目標名稱</label>
                <input
                  type="text"
                  required
                  placeholder="例如：緊急預備金、日本旅遊"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">目標金額 (TWD)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                    value={formData.targetAmount}
                    onChange={(e) => setFormData({ ...formData, targetAmount: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">目前進度 (TWD)</label>
                  <input
                    type="number"
                    min="0"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                    value={formData.currentAmount}
                    onChange={(e) => setFormData({ ...formData, currentAmount: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">目標期限</label>
                <input
                  type="date"
                  required
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                  value={formData.deadline}
                  onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">進度條顏色</label>
                <div className="flex gap-2">
                  {GOAL_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormData({ ...formData, color })}
                      className={`w-7 h-7 rounded-full ${color} ${
                        formData.color === color ? 'ring-2 ring-offset-2 ring-slate-900' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-md"
              >
                儲存目標
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 存入/扣除 Modal */}
      {adjustGoal && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-base">
                {adjustGoal.mode === 'add' ? '記錄存入' : '調整扣除'} — {adjustGoal.goal.name}
              </h3>
              <button onClick={() => setAdjustGoal(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">金額 (TWD)</label>
                <input
                  type="number"
                  required
                  min="1"
                  autoFocus
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-lg font-bold tabular-nums"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className={`w-full py-2.5 rounded-xl text-white font-bold ${
                  adjustGoal.mode === 'add' ? 'bg-indigo-600' : 'bg-slate-800'
                }`}
              >
                確認更新
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Goals;
