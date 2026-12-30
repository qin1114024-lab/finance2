import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  Wallet,
  History,
  PieChart,
  Target,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  TrendingUp,
  Coins,
  CreditCard,
  Settings as SettingsIcon,
  FlaskConical,
  Lock,
  Eye,
  Cloud,
  CloudOff,
  Loader2,
} from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Investments from './pages/Investments';
import Currencies from './pages/Currencies';
import Installments from './pages/Installments';
import Reports from './pages/Reports';
import Budgets from './pages/Budgets';
import Goals from './pages/Goals';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Register from './pages/Register';
import {
  BankAccount,
  Budget,
  DataMode,
  FinancialGoal,
  ForeignCurrencyAsset,
  InstallmentPlan,
  MarketSettings,
  PageId,
  SharedDemoDocument,
  StockTrade,
  Transaction,
  UserProfile,
  WorkspaceData,
} from './types';
import { auth, isFirebaseConfigured } from './firebase';
import { getStoredLocalUser, logoutUser, mapFirebaseUser } from './services/auth';
import {
  deleteSharedDemo,
  loadDemoSandbox,
  loadPrivateWorkspace,
  loadSharedDemo,
  publishSharedDemoForProfessor,
  resetDemoSandbox,
  saveDemoSandbox,
  savePrivateWorkspace,
} from './services/storage';
import { createDemoWorkspaceData, createEmptyWorkspaceData } from './utils/demoData';
import { getCurrentMonth, isProfessorEmail } from './utils/finance';
import { DEMO_DEFAULT_MONTH, PROFESSOR_EMAIL } from './constants';

const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [isAuthMode, setIsAuthMode] = useState<'login' | 'register'>('login');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // 工作區模式：private（私人資料）或 demo（獨立展示範例資料）
  const [dataMode, setDataMode] = useState<DataMode>('private');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth());

  // 兩套嚴格隔離的資料狀態
  const [privateData, setPrivateData] = useState<WorkspaceData>(() => createEmptyWorkspaceData());
  const [demoData, setDemoData] = useState<WorkspaceData>(() => createDemoWorkspaceData());
  const [sharedDemoDoc, setSharedDemoDoc] = useState<SharedDemoDocument | null>(null);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  // 是否為教授帳號檢視模式（讀取雲端共享示範資料時強制唯讀）
  const isProf = isProfessorEmail(user?.email);
  const isViewingCloudSharedDemo =
    dataMode === 'demo' &&
    user?.provider === 'firebase' &&
    sharedDemoDoc !== null &&
    sharedDemoDoc.ownerUid !== user.uid;
  const isReadOnly = isViewingCloudSharedDemo || (dataMode === 'demo' && isProf && user?.uid !== sharedDemoDoc?.ownerUid);

  // Firebase Auth 監聽
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const localUser = getStoredLocalUser();
      if (localUser) {
        setUser(localUser);
        if (localUser.uid === 'local-demo-viewer' || isProfessorEmail(localUser.email)) {
          setDataMode('demo');
          setSelectedMonth(DEMO_DEFAULT_MONTH);
        }
      }
      setLoading(false);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged((fbUser) => {
      if (fbUser) {
        const mapped = mapFirebaseUser(fbUser);
        setUser(mapped);
        if (isProfessorEmail(mapped.email)) {
          setDataMode('demo');
          setSelectedMonth(DEMO_DEFAULT_MONTH);
        }
      } else {
        setUser(null);
        hydratedUidRef.current = null;
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 載入該使用者的私人資料與獨立示範資料
  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadAll = async () => {
      setSyncError(null);
      try {
        const loadedPrivate = await loadPrivateWorkspace(user);
        if (!active) return;
        setPrivateData(loadedPrivate);

        const loadedSandbox = loadDemoSandbox(user.uid);
        if (!active) return;
        setDemoData(loadedSandbox);

        if (isFirebaseConfigured && user.provider === 'firebase') {
          try {
            const cloudDemo = await loadSharedDemo(user);
            if (active && cloudDemo) {
              setSharedDemoDoc(cloudDemo);
              // 教授登入或檢視他人分享的範例時，自動使用雲端授權示範資料（唯讀）
              if (isProfessorEmail(user.email) && cloudDemo.ownerUid !== user.uid) {
                setDemoData(cloudDemo.snapshot);
              }
            }
          } catch (err) {
            // 尚未發布或無權讀取共享示範時不阻斷私人使用
            console.info('讀取雲端共享示範資料：', err);
          }
        }

        hydratedUidRef.current = user.uid;
      } catch (err) {
        if (!active) return;
        setSyncError(err instanceof Error ? err.message : '讀取資料失敗');
        showToast('讀取雲端資料時發生錯誤，請檢查 Firestore 權限設定。', 'error');
      }
    };

    loadAll();
    return () => {
      active = false;
    };
  }, [user, showToast]);

  // 私人資料自動防抖儲存（僅限本人 UID 路徑）
  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

    setSyncStatus('saving');
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await savePrivateWorkspace(user, privateData);
        setSyncStatus('saved');
        setSyncError(null);
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : '同步失敗');
      }
    }, 600);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [privateData, user]);

  // 獨立範例沙盒自動儲存（唯讀檢視他人分享時不寫入）
  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    if (isReadOnly) return;
    saveDemoSandbox(user.uid, demoData);
  }, [demoData, user, isReadOnly]);

  // 取得目前顯示的工作區與更新函式
  const activeWorkspace: WorkspaceData = dataMode === 'private' ? privateData : demoData;

  const updateActiveWorkspace = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData) => {
      if (isReadOnly) {
        showToast('目前為唯讀示範檢視模式，無法修改資料。', 'info');
        return;
      }
      if (dataMode === 'private') {
        setPrivateData((prev) => updater(prev));
      } else {
        setDemoData((prev) => updater(prev));
      }
    },
    [dataMode, isReadOnly, showToast]
  );

  // 為各子頁面提供相容的 state setter
  const setAccounts: React.Dispatch<React.SetStateAction<BankAccount[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        accounts: typeof action === 'function' ? action(prev.accounts) : action,
      })),
    [updateActiveWorkspace]
  );

  const setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        transactions: typeof action === 'function' ? action(prev.transactions) : action,
      })),
    [updateActiveWorkspace]
  );

  const setBudgets: React.Dispatch<React.SetStateAction<Budget[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        budgets: typeof action === 'function' ? action(prev.budgets) : action,
      })),
    [updateActiveWorkspace]
  );

  const setGoals: React.Dispatch<React.SetStateAction<FinancialGoal[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        goals: typeof action === 'function' ? action(prev.goals) : action,
      })),
    [updateActiveWorkspace]
  );

  const setStockTrades: React.Dispatch<React.SetStateAction<StockTrade[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        stockTrades: typeof action === 'function' ? action(prev.stockTrades) : action,
      })),
    [updateActiveWorkspace]
  );

  const setFxAssets: React.Dispatch<React.SetStateAction<ForeignCurrencyAsset[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        fxAssets: typeof action === 'function' ? action(prev.fxAssets) : action,
      })),
    [updateActiveWorkspace]
  );

  const setInstallments: React.Dispatch<React.SetStateAction<InstallmentPlan[]>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        installments: typeof action === 'function' ? action(prev.installments) : action,
      })),
    [updateActiveWorkspace]
  );

  const setMarketSettings: React.Dispatch<React.SetStateAction<MarketSettings>> = useCallback(
    (action) =>
      updateActiveWorkspace((prev) => ({
        ...prev,
        marketSettings: typeof action === 'function' ? action(prev.marketSettings) : action,
      })),
    [updateActiveWorkspace]
  );

  // 一鍵載入期末展示範例資料（切換至獨立沙盒，絕不覆蓋私人資料）
  const handleLoadDemoSandbox = () => {
    if (!user) return;
    if (isViewingCloudSharedDemo && sharedDemoDoc) {
      setDemoData(sharedDemoDoc.snapshot);
      setDataMode('demo');
      setSelectedMonth(DEMO_DEFAULT_MONTH);
      showToast('已切換至雲端授權唯讀示範資料。', 'info');
      return;
    }
    const fresh = resetDemoSandbox(user.uid);
    setDemoData(fresh);
    setDataMode('demo');
    setSelectedMonth(DEMO_DEFAULT_MONTH);
    setCurrentPage('dashboard');
    showToast('已載入獨立的 2026 期末展示範例資料，您的私人資料未受任何影響。', 'success');
  };

  const handleSwitchMode = (mode: DataMode) => {
    setDataMode(mode);
    if (mode === 'demo') {
      setSelectedMonth(DEMO_DEFAULT_MONTH);
    } else {
      setSelectedMonth(getCurrentMonth());
    }
  };

  const handlePublishSharedDemo = async () => {
    if (!user) return;
    const published = await publishSharedDemoForProfessor(user, demoData);
    setSharedDemoDoc(published);
    showToast(`已發布獨立示範資料供 ${PROFESSOR_EMAIL} 唯讀檢視（不含私人資料）。`, 'success');
  };

  const handleRefreshSharedDemo = async () => {
    if (!user) return;
    const cloudDemo = await loadSharedDemo(user);
    setSharedDemoDoc(cloudDemo);
    if (cloudDemo) {
      setDemoData(cloudDemo.snapshot);
      setDataMode('demo');
      setSelectedMonth(DEMO_DEFAULT_MONTH);
      showToast('已載入雲端授權示範資料（唯讀）。', 'success');
    } else {
      showToast('目前尚無已發布的雲端示範資料。', 'info');
    }
  };

  const handleDeleteSharedDemo = async () => {
    if (!user) return;
    await deleteSharedDemo(user);
    setSharedDemoDoc(null);
    showToast('已撤回雲端示範資料分享。', 'info');
  };

  const handleAuthSuccess = (profile: UserProfile, openDemoDirectly = false) => {
    setUser(profile);
    if (openDemoDirectly || isProfessorEmail(profile.email)) {
      setDataMode('demo');
      setSelectedMonth(DEMO_DEFAULT_MONTH);
    } else {
      setDataMode('private');
      setSelectedMonth(getCurrentMonth());
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    hydratedUidRef.current = null;
    setPrivateData(createEmptyWorkspaceData());
    setSharedDemoDoc(null);
    setDataMode('private');
    setCurrentPage('dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-slate-500 font-medium">WealthWisdom 系統載入中...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return isAuthMode === 'login' ? (
      <Login onLogin={handleAuthSuccess} onSwitch={() => setIsAuthMode('register')} />
    ) : (
      <Register onRegister={handleAuthSuccess} onSwitch={() => setIsAuthMode('login')} />
    );
  }

  const navItems: { id: PageId; label: string; icon: React.ReactNode; section: string }[] = [
    { id: 'dashboard', label: '資產總覽', icon: <LayoutDashboard size={19} />, section: '總覽' },
    { id: 'accounts', label: '銀行帳戶', icon: <Wallet size={19} />, section: '帳務' },
    { id: 'transactions', label: '日常記帳', icon: <History size={19} />, section: '帳務' },
    { id: 'investments', label: '股票投資', icon: <TrendingUp size={19} />, section: '資產' },
    { id: 'currencies', label: '外幣資產', icon: <Coins size={19} />, section: '資產' },
    { id: 'installments', label: '分期負債', icon: <CreditCard size={19} />, section: '資產' },
    { id: 'budgets', label: '每月預算', icon: <ShieldCheck size={19} />, section: '規劃' },
    { id: 'goals', label: '儲蓄目標', icon: <Target size={19} />, section: '規劃' },
    { id: 'reports', label: '統計報表', icon: <PieChart size={19} />, section: '分析' },
    { id: 'settings', label: '資料與權限', icon: <SettingsIcon size={19} />, section: '系統' },
  ];

  const ownerUidForWrites = dataMode === 'demo' ? 'demo-sandbox' : user.uid;

  return (
    <div className="min-h-screen flex bg-[#f8fafc]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-72 bg-white border-r border-slate-200 shadow-sm fixed inset-y-0 z-30">
        <div className="p-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm shadow-indigo-200">
              <ShieldCheck className="text-white" size={20} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight leading-none">
                WealthWisdom
              </h1>
              <p className="text-[10px] text-slate-400 font-bold tracking-wider mt-1">
                FINTECH 智慧財務管理
              </p>
            </div>
          </div>

          {/* 私人 vs 獨立範例切換 */}
          <div className="mt-4 bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1 text-xs font-bold">
            <button
              onClick={() => handleSwitchMode('private')}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                dataMode === 'private'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Lock size={13} /> 私人資料
            </button>
            <button
              onClick={() => handleSwitchMode('demo')}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                dataMode === 'demo'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <FlaskConical size={13} /> 展示範例
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl transition-all text-sm ${
                currentPage === item.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100 font-bold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
              }`}
            >
              <span className={currentPage === item.id ? 'text-white' : 'text-slate-400'}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 mt-auto border-t border-slate-100">
          {/* 雲端同步狀態 */}
          <div className="mb-3 px-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              {user.provider === 'firebase' ? (
                syncStatus === 'saving' ? (
                  <>
                    <Loader2 size={12} className="animate-spin text-indigo-500" /> 同步 Firestore 中...
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <CloudOff size={12} className="text-rose-500" /> 同步失敗
                  </>
                ) : (
                  <>
                    <Cloud size={12} className="text-emerald-500" /> 已同步至雲端
                  </>
                )
              ) : (
                <>
                  <CloudOff size={12} className="text-amber-500" /> 本機隔離儲存
                </>
              )}
            </span>
            {isProf && (
              <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold text-[10px]">
                教授
              </span>
            )}
          </div>

          <div className="bg-slate-50 rounded-2xl p-3 mb-2.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-700 font-black text-base shrink-0">
              {(user.displayName || user.email || 'U')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{user.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-rose-600 hover:bg-rose-50 rounded-xl transition-all font-bold text-sm"
          >
            <LogOut size={16} />
            安全登出
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-72 min-h-screen flex flex-col">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-4 h-16 z-40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white" size={18} />
            </div>
            <span className="font-black text-slate-900 tracking-tight">WealthWisdom</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSwitchMode(dataMode === 'private' ? 'demo' : 'private')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                dataMode === 'demo'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {dataMode === 'demo' ? <FlaskConical size={13} /> : <Lock size={13} />}
              {dataMode === 'demo' ? '範例中' : '私人'}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 bg-slate-100 rounded-xl text-slate-700"
              aria-label="開啟選單"
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-slate-900/50 z-50 lg:hidden backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <div
              className="absolute top-0 right-0 bottom-0 w-72 bg-white p-5 shadow-2xl overflow-y-auto flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-5">
                <h2 className="font-black text-lg text-slate-900">功能選單</h2>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 bg-slate-100 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>
              <nav className="space-y-1.5 flex-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCurrentPage(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm ${
                      currentPage === item.id
                        ? 'bg-indigo-600 text-white font-bold shadow-sm'
                        : 'text-slate-700 bg-slate-50 font-medium'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
              <div className="pt-4 mt-4 border-t border-slate-100">
                <p className="text-xs text-slate-500 px-2 mb-2 truncate">{user.email}</p>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 text-rose-600 bg-rose-50 rounded-xl font-bold text-sm"
                >
                  <LogOut size={18} /> 安全登出
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 模式提示橫幅 */}
        {dataMode === 'demo' && (
          <div
            className={`px-4 md:px-8 py-2.5 text-xs md:text-sm flex flex-wrap items-center justify-between gap-2 border-b ${
              isReadOnly
                ? 'bg-purple-50 border-purple-200 text-purple-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {isReadOnly ? <Eye size={16} className="shrink-0" /> : <FlaskConical size={16} className="shrink-0" />}
              <span>
                {isReadOnly
                  ? `【教授唯讀展示模式】正在檢視已授權之獨立示範資料（非私人資料），所有修改功能已停用。`
                  : `【獨立範例沙盒模式】目前顯示為 2026 期末展示範例資料，與您的私人財務資料完全隔離、不會覆蓋。`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!isReadOnly && (
                <button
                  onClick={handleLoadDemoSandbox}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors"
                >
                  重置為指定範例
                </button>
              )}
              <button
                onClick={() => handleSwitchMode('private')}
                className="px-3 py-1 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-bold transition-colors"
              >
                返回私人資料
              </button>
            </div>
          </div>
        )}

        {syncError && user.provider === 'firebase' && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 md:px-8 py-2 text-xs text-rose-700">
            雲端同步警示：{syncError}
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm">
            <div
              className={`px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold border ${
                toast.type === 'success'
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : toast.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : 'bg-slate-900 text-white border-slate-800'
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}

        {/* Page Container */}
        <div className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 md:p-8 lg:p-10">
          {currentPage === 'dashboard' && (
            <Dashboard
              accounts={activeWorkspace.accounts}
              transactions={activeWorkspace.transactions}
              budgets={activeWorkspace.budgets}
              goals={activeWorkspace.goals}
              stockTrades={activeWorkspace.stockTrades}
              fxAssets={activeWorkspace.fxAssets}
              installments={activeWorkspace.installments}
              marketSettings={activeWorkspace.marketSettings}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              dataMode={dataMode}
              isReadOnly={isReadOnly}
              onLoadDemo={handleLoadDemoSandbox}
              setCurrentPage={setCurrentPage}
            />
          )}
          {currentPage === 'accounts' && (
            <Accounts
              accounts={activeWorkspace.accounts}
              setAccounts={setAccounts}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'transactions' && (
            <Transactions
              transactions={activeWorkspace.transactions}
              setTransactions={setTransactions}
              accounts={activeWorkspace.accounts}
              setAccounts={setAccounts}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
              selectedMonth={selectedMonth}
            />
          )}
          {currentPage === 'investments' && (
            <Investments
              stockTrades={activeWorkspace.stockTrades}
              setStockTrades={setStockTrades}
              marketSettings={activeWorkspace.marketSettings}
              setMarketSettings={setMarketSettings}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'currencies' && (
            <Currencies
              fxAssets={activeWorkspace.fxAssets}
              setFxAssets={setFxAssets}
              marketSettings={activeWorkspace.marketSettings}
              setMarketSettings={setMarketSettings}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'installments' && (
            <Installments
              installments={activeWorkspace.installments}
              setInstallments={setInstallments}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'budgets' && (
            <Budgets
              budgets={activeWorkspace.budgets}
              setBudgets={setBudgets}
              transactions={activeWorkspace.transactions}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'goals' && (
            <Goals
              goals={activeWorkspace.goals}
              setGoals={setGoals}
              accounts={activeWorkspace.accounts}
              currentUserId={ownerUidForWrites}
              isDemoMode={dataMode === 'demo'}
              isReadOnly={isReadOnly}
            />
          )}
          {currentPage === 'reports' && (
            <Reports
              transactions={activeWorkspace.transactions}
              accounts={activeWorkspace.accounts}
              budgets={activeWorkspace.budgets}
              goals={activeWorkspace.goals}
              stockTrades={activeWorkspace.stockTrades}
              fxAssets={activeWorkspace.fxAssets}
              installments={activeWorkspace.installments}
              marketSettings={activeWorkspace.marketSettings}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
            />
          )}
          {currentPage === 'settings' && (
            <Settings
              user={user}
              dataMode={dataMode}
              sharedDemoDoc={sharedDemoDoc}
              onSwitchMode={handleSwitchMode}
              onLoadDemoSandbox={handleLoadDemoSandbox}
              onPublishSharedDemo={handlePublishSharedDemo}
              onRefreshSharedDemo={handleRefreshSharedDemo}
              onDeleteSharedDemo={handleDeleteSharedDemo}
              showToast={showToast}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
