import React, { useMemo, useState } from 'react';
import { Plus, Trash2, ShieldCheck, X, AlertTriangle, Pencil } from 'lucide-react';
import { Budget, Transaction } from '../types';
import { CATEGORIES } from '../constants';
import { formatMoney, generateId } from '../utils/finance';

interface BudgetsProps {
  budgets: Budget[];
  setBudgets: React.Dispatch<React.SetStateAction<Budget[]>>;
  transactions: Transaction[];
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const Budgets: React.FC<BudgetsProps> = ({
  budgets,
  setBudgets,
  transactions,
  selectedMonth,
  setSelectedMonth,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const expenseCategories = CATEGORIES.filter((c) => c.type === 'EXPENSE');
  const [formData, setFormData] = useState({
    category: expenseCategories[0]?.name || '飲食',
    limit: '',
  });

  const monthBudgets = useMemo(
    () => budgets.filter((b) => !b.period || b.period === selectedMonth),
    [budgets, selectedMonth]
  );

  const monthExpenseTx = useMemo(
    () => transactions.filter((t) => t.type === 'EXPENSE' && t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const enrichedBudgets = useMemo(() => {
    return monthBudgets.map((b) => {
      const spent = monthExpenseTx
        .filter((t) => t.category === b.category)
        .reduce((sum, t) => sum + t.amount, 0);
      const percent = b.limit > 0 ? (spent / b.limit) * 100 : 0;
      return { ...b, spent, percent, remaining: b.limit - spent };
    });
  }, [monthBudgets, monthExpenseTx]);

  const overBudgetItems = enrichedBudgets.filter((b) => b.spent > b.limit);
  const totalBudgetLimit = enrichedBudgets.reduce((s, b) => s + b.limit, 0);
  const totalBudgetSpent = enrichedBudgets.reduce((s, b) => s + b.spent, 0);

  const openAdd = () => {
    setEditingBudget(null);
    setFormData({ category: expenseCategories[0]?.name || '飲食', limit: '' });
    setIsModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditingBudget(b);
    setFormData({ category: b.category, limit: String(b.limit) });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const limit = parseFloat(formData.limit);
    if (!Number.isFinite(limit) || limit <= 0) {
      alert('請輸入大於 0 的預算上限。');
      return;
    }

    if (!editingBudget) {
      const duplicate = monthBudgets.find((b) => b.category === formData.category);
      if (duplicate) {
        alert(`${selectedMonth} 已有「${formData.category}」的預算設定，請改用編輯功能。`);
        return;
      }
    }

    const item: Budget = {
      id: editingBudget ? editingBudget.id : generateId('bud'),
      userId: currentUserId,
      category: formData.category,
      limit,
      period: selectedMonth,
      isDemo: isDemoMode ? true : editingBudget?.isDemo,
    };

    if (editingBudget) {
      setBudgets((prev) => prev.map((b) => (b.id === editingBudget.id ? item : b)));
    } else {
      setBudgets((prev) => [...prev, item]);
    }
    setIsModalOpen(false);
  };

  const deleteBudget = (id: string) => {
    if (isReadOnly) return;
    if (confirm('確定刪除此分類預算？')) {
      setBudgets((prev) => prev.filter((b) => b.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">每月預算與超支提醒</h2>
          <p className="text-slate-500 text-sm mt-0.5">達 80% 黃燈提醒、超過 100% 紅燈超支警示</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 font-bold text-sm"
          />
          {!isReadOnly && (
            <button
              onClick={openAdd}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-100"
            >
              <Plus size={18} /> 設定預算
            </button>
          )}
        </div>
      </header>

      {/* 超支提醒橫幅 */}
      {overBudgetItems.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-sm text-rose-800">
          <AlertTriangle size={20} className="shrink-0 mt-0.5 text-rose-600" />
          <div>
            <p className="font-bold">{selectedMonth} 偵測到 {overBudgetItems.length} 個分類超支！</p>
            <p className="text-xs mt-1">
              {overBudgetItems
                .map((b) => `「${b.category}」超支 ${formatMoney(b.spent - b.limit)}`)
                .join('；')}
            </p>
          </div>
        </div>
      )}

      {/* 總覽條 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">本月總預算額度</p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {formatMoney(totalBudgetLimit)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">已控管分類實際支出</p>
          <p className="text-2xl font-black text-indigo-600 mt-1 tabular-nums">
            {formatMoney(totalBudgetSpent)}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-500">剩餘總額度</p>
          <p
            className={`text-2xl font-black mt-1 tabular-nums ${
              totalBudgetLimit - totalBudgetSpent >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatMoney(totalBudgetLimit - totalBudgetSpent)}
          </p>
        </div>
      </div>

      {/* 各分類卡片 */}
      {enrichedBudgets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {enrichedBudgets.map((b) => {
            const isOver = b.percent > 100;
            const isWarn = b.percent >= 80 && b.percent <= 100;
            return (
              <div
                key={b.id}
                className={`bg-white p-6 rounded-2xl shadow-sm border flex flex-col justify-between ${
                  isOver ? 'border-rose-200 ring-1 ring-rose-100' : isWarn ? 'border-amber-200' : 'border-slate-100'
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`p-2 rounded-xl ${
                          isOver
                            ? 'bg-rose-50 text-rose-600'
                            : isWarn
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-indigo-50 text-indigo-600'
                        }`}
                      >
                        {isOver ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 flex items-center gap-1.5">
                          {b.category}
                          {b.isDemo && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              範例
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-slate-400">{b.period || selectedMonth}</span>
                      </div>
                    </div>
                    {!isReadOnly && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => openEdit(b)}
                          className="p-1.5 text-slate-300 hover:text-indigo-600"
                          aria-label="編輯預算"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => deleteBudget(b.id)}
                          className="p-1.5 text-slate-300 hover:text-rose-600"
                          aria-label="刪除預算"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-600 tabular-nums">已支 {formatMoney(b.spent)}</span>
                    <span
                      className={`font-black tabular-nums ${
                        isOver ? 'text-rose-600' : isWarn ? 'text-amber-600' : 'text-slate-900'
                      }`}
                    >
                      {b.percent.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${Math.min(b.percent, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs tabular-nums">
                  <span className="text-slate-400">額度 {formatMoney(b.limit)}</span>
                  <span className={b.remaining < 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-semibold'}>
                    {b.remaining < 0
                      ? `超支 ${formatMoney(Math.abs(b.remaining))}`
                      : `剩餘 ${formatMoney(b.remaining)}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-400 text-sm">
          {selectedMonth} 尚未設定任何分類預算
        </div>
      )}

      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-lg">{editingBudget ? '編輯分類預算' : '新增分類預算'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">支出分類</label>
                <select
                  disabled={Boolean(editingBudget)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm disabled:bg-slate-100"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {selectedMonth} 預算上限 (TWD)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                  value={formData.limit}
                  onChange={(e) => setFormData({ ...formData, limit: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-md"
              >
                儲存設定
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Budgets;
