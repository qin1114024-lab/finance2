import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, Wallet, Info } from 'lucide-react';
import { BankAccount } from '../types';
import { ACCOUNT_COLORS } from '../constants';
import { formatMoney, generateId } from '../utils/finance';

interface AccountsProps {
  accounts: BankAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<BankAccount[]>>;
  currentUserId: string;
  isDemoMode: boolean;
  isReadOnly: boolean;
}

const Accounts: React.FC<AccountsProps> = ({
  accounts,
  setAccounts,
  currentUserId,
  isDemoMode,
  isReadOnly,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    balance: '',
    bankName: '',
    color: ACCOUNT_COLORS[0],
  });

  const totalTwd = accounts.reduce((sum, a) => sum + a.balance, 0);

  const handleOpenAdd = () => {
    setEditingAccount(null);
    setFormData({ name: '', balance: '0', bankName: '', color: ACCOUNT_COLORS[0] });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (account: BankAccount) => {
    setEditingAccount(account);
    setFormData({
      name: account.name,
      balance: account.balance.toString(),
      bankName: account.bankName,
      color: account.color,
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    if (isReadOnly) return;
    if (confirm('確定要刪除此帳戶嗎？相關歷史交易不會被刪除，但建議先確認餘額是否已調整。')) {
      setAccounts((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    const balanceNum = parseFloat(formData.balance);
    if (!Number.isFinite(balanceNum)) return;

    const newAccount: BankAccount = {
      id: editingAccount ? editingAccount.id : generateId('acc'),
      userId: currentUserId,
      name: formData.name.trim(),
      balance: balanceNum,
      bankName: formData.bankName.trim(),
      color: formData.color,
      isDemo: isDemoMode ? true : editingAccount?.isDemo,
    };

    if (editingAccount) {
      setAccounts((prev) => prev.map((a) => (a.id === editingAccount.id ? newAccount : a)));
    } else {
      setAccounts((prev) => [...prev, newAccount]);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">銀行與現金帳戶 (TWD)</h2>
          <p className="text-slate-500 text-sm mt-0.5">管理台幣活存、薪轉戶與現金餘額</p>
        </div>
        {!isReadOnly && (
          <button
            onClick={handleOpenAdd}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 self-start sm:self-auto shadow-md shadow-indigo-100"
          >
            <Plus size={18} /> 新增帳戶
          </button>
        )}
      </header>

      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-900">
        <Info size={16} className="shrink-0 mt-0.5 text-blue-600" />
        <p>
          <strong>防重複計算提醒：</strong>此頁面僅管理 <strong>新台幣 (TWD)</strong>{' '}
          現金與銀行帳戶。外幣存款（USD/JPY/EUR）與股票投資部位請分別於「外幣資產」與「股票投資」頁面維護，資產總覽會自動分項加總，避免重複計算。
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Wallet size={22} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500">台幣帳戶合計餘額</p>
            <p className="text-2xl font-black text-slate-900 tabular-nums">{formatMoney(totalTwd)}</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-400">共 {accounts.length} 個帳戶</span>
      </div>

      {accounts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-md transition-all"
            >
              <div className={`h-2 ${account.color}`} />
              <div className="p-6">
                <div className="flex justify-between items-start gap-2 mb-4">
                  <div className="min-w-0">
                    <h4 className="font-bold text-lg text-slate-900 truncate flex items-center gap-2">
                      {account.name}
                      {account.isDemo && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
                          範例
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">{account.bankName}</p>
                  </div>
                  {!isReadOnly && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEdit(account)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        aria-label="編輯帳戶"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(account.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                        aria-label="刪除帳戶"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-6">
                  <p className="text-xs text-slate-400 mb-1">目前餘額 (TWD)</p>
                  <p className="text-2xl font-black text-slate-900 tabular-nums">
                    {formatMoney(account.balance)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-400">
          <Wallet size={36} className="mx-auto mb-3 opacity-40" />
          <p className="font-semibold text-slate-600">尚未新增任何銀行帳戶</p>
          <p className="text-xs mt-1">新增帳戶後即可在日常記帳中自動連動餘額。</p>
        </div>
      )}

      {isModalOpen && !isReadOnly && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg">{editingAccount ? '編輯帳戶' : '新增台幣帳戶'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">帳戶名稱</label>
                <input
                  type="text"
                  required
                  placeholder="例如：薪資轉帳、錢包現金"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">銀行／機構名稱</label>
                <input
                  type="text"
                  required
                  placeholder="例如：中國信託、國泰世華、現金"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                  value={formData.bankName}
                  onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">目前餘額 (TWD)</label>
                <input
                  type="number"
                  step="1"
                  required
                  placeholder="0"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                  value={formData.balance}
                  onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">代表顏色</label>
                <div className="flex gap-2.5">
                  {ACCOUNT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormData({ ...formData, color })}
                      className={`w-8 h-8 rounded-full ${color} transition-transform ${
                        formData.color === color ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md mt-2"
              >
                儲存帳戶
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Accounts;
