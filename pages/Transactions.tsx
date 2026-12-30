import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil, X, Search, Download, Filter } from 'lucide-react';
import { BankAccount, Transaction, TransactionType } from '../types';
import { CATEGORIES } from '../constants';
import { exportTransactionsToCsv, formatMoney, generateId, getTodayString } from '../utils/finance';

interface TransactionsProps {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  accounts: BankAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<BankAccount[]>>;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
  selectedMonth: string;
}

const Transactions: React.FC<TransactionsProps> = ({
  transactions,
  setTransactions,
  accounts,
  setAccounts,
  currentUserId,
  isDemoMode,
  isReadOnly,
  selectedMonth,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // 篩選條件
  const [filterType, setFilterType] = useState<'ALL' | TransactionType>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [formData, setFormData] = useState({
    accountId: accounts[0]?.id || '',
    amount: '',
    type: 'EXPENSE' as TransactionType,
    category: CATEGORIES.find((c) => c.type === 'EXPENSE')?.name || '飲食',
    date: getTodayString(),
    note: '',
  });

  const openAddModal = () => {
    setEditingTx(null);
    setFormData({
      accountId: accounts[0]?.id || '',
      amount: '',
      type: 'EXPENSE',
      category: CATEGORIES.find((c) => c.type === 'EXPENSE')?.name || '飲食',
      date: selectedMonth ? `${selectedMonth}-01` : getTodayString(),
      note: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (t: Transaction) => {
    setEditingTx(t);
    setFormData({
      accountId: t.accountId,
      amount: String(t.amount),
      type: t.type,
      category: t.category,
      date: t.date,
      note: t.note,
    });
    setIsModalOpen(true);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    const validCategories = CATEGORIES.filter((c) => c.type === nextType);
    const keepCategory = validCategories.some((c) => c.name === formData.category);
    setFormData({
      ...formData,
      type: nextType,
      category: keepCategory ? formData.category : validCategories[0]?.name || '',
    });
  };

  const handleDelete = (id: string) => {
    if (isReadOnly) return;
    const t = transactions.find((item) => item.id === id);
    if (!t) return;
    if (confirm('確定刪除此筆收支紀錄？對應的銀行帳戶餘額將會自動回滾。')) {
      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id === t.accountId) {
            return {
              ...acc,
              balance: acc.balance + (t.type === 'INCOME' ? -t.amount : t.amount),
            };
          }
          return acc;
        })
      );
      setTransactions((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const amount = parseFloat(formData.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      alert('請輸入大於 0 的金額。');
      return;
    }

    const updatedTx: Transaction = {
      id: editingTx ? editingTx.id : generateId('tx'),
      userId: currentUserId,
      accountId: formData.accountId,
      amount,
      type: formData.type,
      category: formData.category,
      date: formData.date,
      note: formData.note.trim(),
      isDemo: isDemoMode ? true : editingTx?.isDemo,
    };

    if (editingTx) {
      // 先回滾舊交易影響，再套用新交易影響
      setAccounts((prev) =>
        prev.map((acc) => {
          let nextBal = acc.balance;
          if (acc.id === editingTx.accountId) {
            nextBal += editingTx.type === 'INCOME' ? -editingTx.amount : editingTx.amount;
          }
          if (acc.id === updatedTx.accountId) {
            nextBal += updatedTx.type === 'INCOME' ? updatedTx.amount : -updatedTx.amount;
          }
          return nextBal === acc.balance ? acc : { ...acc, balance: nextBal };
        })
      );
      setTransactions((prev) => prev.map((t) => (t.id === editingTx.id ? updatedTx : t)));
    } else {
      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id === updatedTx.accountId) {
            return {
              ...acc,
              balance: acc.balance + (updatedTx.type === 'INCOME' ? amount : -amount),
            };
          }
          return acc;
        })
      );
      setTransactions((prev) => [updatedTx, ...prev]);
    }
    setIsModalOpen(false);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...transactions]
      .filter((t) => (filterType === 'ALL' ? true : t.type === filterType))
      .filter((t) => (filterCategory === 'ALL' ? true : t.category === filterCategory))
      .filter((t) => (startDate ? t.date >= startDate : true))
      .filter((t) => (endDate ? t.date <= endDate : true))
      .filter((t) =>
        q
          ? t.category.toLowerCase().includes(q) ||
            (t.note || '').toLowerCase().includes(q) ||
            t.date.includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, filterType, filterCategory, searchTerm, startDate, endDate]);

  const filteredIncome = filteredTransactions
    .filter((t) => t.type === 'INCOME')
    .reduce((s, t) => s + t.amount, 0);
  const filteredExpense = filteredTransactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((s, t) => s + t.amount, 0);

  const resetFilters = () => {
    setFilterType('ALL');
    setFilterCategory('ALL');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
  };

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>(CATEGORIES.map((c) => c.name));
    transactions.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [transactions]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">日常記帳明細</h2>
          <p className="text-slate-500 text-sm mt-0.5">支援搜尋、日期與分類篩選、CSV 安全匯出</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              exportTransactionsToCsv(
                filteredTransactions,
                accounts,
                isDemoMode ? 'WealthWisdom_範例收支' : 'WealthWisdom_收支紀錄'
              )
            }
            disabled={filteredTransactions.length === 0}
            className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 text-sm font-bold disabled:opacity-50"
          >
            <Download size={16} /> 匯出 CSV
          </button>
          {!isReadOnly && (
            <button
              onClick={openAddModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-100"
            >
              <Plus size={18} /> 新增紀錄
            </button>
          )}
        </div>
      </header>

      {/* 篩選列 */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              type="text"
              placeholder="搜尋分類、備註或日期..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex bg-slate-100 rounded-xl p-1 shrink-0">
            {(['ALL', 'INCOME', 'EXPENSE'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filterType === type ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {type === 'ALL' ? '全部' : type === 'INCOME' ? '收入' : '支出'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="flex items-center gap-1 text-slate-500 font-semibold">
            <Filter size={14} /> 進階篩選：
          </span>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">全部分類</option>
            {allCategoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            aria-label="開始日期"
          />
          <span className="text-slate-400">至</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            aria-label="結束日期"
          />
          {(filterType !== 'ALL' || filterCategory !== 'ALL' || searchTerm || startDate || endDate) && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-indigo-600 font-bold hover:underline"
            >
              清除條件
            </button>
          )}
        </div>
      </div>

      {/* 篩選後小計 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl p-4 border border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500">篩選筆數</span>
          <span className="font-black text-slate-900 tabular-nums">{filteredTransactions.length} 筆</span>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500">收入合計</span>
          <span className="font-black text-emerald-600 tabular-nums">
            +{formatMoney(filteredIncome)}
          </span>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-500">支出合計</span>
          <span className="font-black text-rose-600 tabular-nums">
            −{formatMoney(filteredExpense)}
          </span>
        </div>
      </div>

      {/* 交易明細表 */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs font-bold tracking-wider">
              <tr>
                <th className="px-5 py-3.5">日期</th>
                <th className="px-5 py-3.5">分類</th>
                <th className="px-5 py-3.5">帳戶</th>
                <th className="px-5 py-3.5">備註</th>
                <th className="px-5 py-3.5 text-right">金額 (TWD)</th>
                {!isReadOnly && <th className="px-5 py-3.5 text-center">操作</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-600 whitespace-nowrap tabular-nums">
                    {t.date}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        t.type === 'INCOME'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {t.category}
                    </span>
                    {t.isDemo && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-bold">
                        範例
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                    {accounts.find((a) => a.id === t.accountId)?.name || '未指定帳戶'}
                  </td>
                  <td className="px-5 py-3.5 text-sm text-slate-500 max-w-[240px] truncate">
                    {t.note || '—'}
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right font-bold text-sm whitespace-nowrap tabular-nums ${
                      t.type === 'INCOME' ? 'text-emerald-600' : 'text-slate-900'
                    }`}
                  >
                    {t.type === 'INCOME' ? '+' : '−'}
                    {formatMoney(t.amount)}
                  </td>
                  {!isReadOnly && (
                    <td className="px-5 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(t)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg"
                        aria-label="編輯交易"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(t.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                        aria-label="刪除交易"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={isReadOnly ? 5 : 6} className="px-6 py-16 text-center text-slate-400 text-sm">
                    找不到符合條件的收支紀錄
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 新增/編輯 Modal */}
      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg">{editingTx ? '編輯收支紀錄' : '新增收支紀錄'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleTypeChange('EXPENSE')}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                    formData.type === 'EXPENSE' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  支出
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('INCOME')}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                    formData.type === 'INCOME' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  收入
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">日期</label>
                  <input
                    type="date"
                    required
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">金額 (TWD)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">分類</label>
                <select
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {CATEGORIES.filter((c) => c.type === formData.type).map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">連動銀行帳戶</label>
                {accounts.length > 0 ? (
                  <select
                    required
                    className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.accountId}
                    onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}（餘額 {formatMoney(a.balance)}）
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    目前尚無銀行帳戶，此紀錄將先以「未指定帳戶」儲存；建立帳戶後可編輯綁定。
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">備註</label>
                <input
                  type="text"
                  placeholder="例如：午餐、聚餐、交通卡儲值"
                  className="w-full border border-slate-200 px-3 py-2 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className={`w-full py-3 rounded-xl text-white font-bold transition-all shadow-md ${
                  formData.type === 'INCOME'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {editingTx ? '更新紀錄' : '儲存紀錄'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transactions;
