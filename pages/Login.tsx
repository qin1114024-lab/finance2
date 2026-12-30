import React, { useState } from 'react';
import { ShieldCheck, Cloud, HardDrive, FlaskConical, AlertCircle } from 'lucide-react';
import { UserProfile } from '../types';
import { isFirebaseConfigured, firebaseProjectId } from '../firebase';
import { loginWithEmail, loginWithGoogle, translateAuthError } from '../services/auth';
import { PROFESSOR_EMAIL } from '../constants';

interface LoginProps {
  onLogin: (user: UserProfile, openDemoDirectly?: boolean) => void;
  onSwitch: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin, onSwitch }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const profile = await loginWithEmail(email, password);
      onLogin(profile, false);
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError('');
    try {
      const profile = await loginWithGoogle();
      onLogin(profile, false);
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLocalDemoPreview = () => {
    const guestProfile: UserProfile = {
      uid: 'local-demo-viewer',
      email: 'demo-viewer@local.example',
      displayName: '範例展示訪客',
      emailVerified: false,
      provider: 'local',
    };
    localStorage.setItem('ww_v2_local_session', JSON.stringify(guestProfile));
    onLogin(guestProfile, true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50 px-4 py-10">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-100 p-8">
        <div className="text-center mb-6">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200">
            <ShieldCheck className="text-white" size={28} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">WealthWisdom</h1>
          <p className="text-slate-500 text-sm mt-1">FinTech 智慧理財與資產管理系統</p>
        </div>

        {/* Firebase 連線狀態提示 */}
        <div
          className={`mb-6 rounded-2xl p-3.5 text-xs flex items-start gap-2.5 border ${
            isFirebaseConfigured
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isFirebaseConfigured ? (
            <>
              <Cloud size={16} className="shrink-0 mt-0.5 text-emerald-600" />
              <div>
                <p className="font-bold">已連接 Firebase 雲端專案</p>
                <p className="mt-0.5 opacity-90">
                  專案 ID：<code className="font-mono">{firebaseProjectId}</code>
                  。私人資料依帳號 UID 嚴格隔離；教授帳號 <code className="font-mono">{PROFESSOR_EMAIL}</code>（需通過 Email 驗證或 Google 登入）可唯讀檢視授權示範資料。
                </p>
              </div>
            </>
          ) : (
            <>
              <HardDrive size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="font-bold">目前為本機隔離模式（尚未設定 Firebase 環境變數）</p>
                <p className="mt-0.5 opacity-90">
                  您可立即體驗完整功能與獨立範例資料；資料僅暫存於目前瀏覽器，不涉及跨帳號雲端傳輸。請參閱 README 設定 <code className="font-mono">.env.local</code> 與 Firestore 規則。
                </p>
              </div>
            </>
          )}
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm flex items-start gap-2">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">電子郵件</label>
            <input
              type="email"
              required
              autoComplete="email"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">密碼</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="current-password"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
              placeholder="至少 6 位字元"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-200 flex items-center justify-center disabled:opacity-60"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              isFirebaseConfigured ? '登入雲端帳戶' : '進入本機個人帳戶'
            )}
          </button>
        </form>

        {isFirebaseConfigured && (
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading || googleLoading}
            className="w-full mt-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-60"
          >
            {googleLoading ? (
              <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
            ) : (
              <span>使用 Google 帳號登入（推薦教授驗證）</span>
            )}
          </button>
        )}

        {!isFirebaseConfigured && (
          <button
            type="button"
            onClick={handleLocalDemoPreview}
            className="w-full mt-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-sm"
          >
            <FlaskConical size={16} />
            直接預覽期末展示範例資料（獨立沙盒）
          </button>
        )}

        <div className="mt-6 text-center text-sm text-slate-600">
          還沒有帳戶？{' '}
          <button onClick={onSwitch} className="text-indigo-600 font-bold hover:underline">
            立即註冊
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
