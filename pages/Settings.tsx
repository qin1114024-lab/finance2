import React, { useState } from 'react';
import {
  ShieldCheck,
  Cloud,
  HardDrive,
  FlaskConical,
  Upload,
  RefreshCw,
  Trash2,
  MailCheck,
  Lock,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import { DataMode, SharedDemoDocument, UserProfile } from '../types';
import { firebaseProjectId, isFirebaseConfigured } from '../firebase';
import { PROFESSOR_EMAIL, SHARED_DEMO_DOC_ID } from '../constants';
import { isProfessorEmail } from '../utils/finance';
import { resendVerificationEmail } from '../services/auth';

interface SettingsProps {
  user: UserProfile;
  dataMode: DataMode;
  sharedDemoDoc: SharedDemoDocument | null;
  onSwitchMode: (mode: DataMode) => void;
  onLoadDemoSandbox: () => void;
  onPublishSharedDemo: () => Promise<void>;
  onRefreshSharedDemo: () => Promise<void>;
  onDeleteSharedDemo: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const Settings: React.FC<SettingsProps> = ({
  user,
  dataMode,
  sharedDemoDoc,
  onSwitchMode,
  onLoadDemoSandbox,
  onPublishSharedDemo,
  onRefreshSharedDemo,
  onDeleteSharedDemo,
  showToast,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const isProf = isProfessorEmail(user.email);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失敗', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-black text-slate-900">資料隔離、雲端同步與權限設定</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          管理 Firebase 連線狀態、獨立展示範例資料與教授唯讀授權
        </p>
      </header>

      {/* 目前連線與帳號狀態 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            {isFirebaseConfigured ? (
              <Cloud size={18} className="text-emerald-600" />
            ) : (
              <HardDrive size={18} className="text-amber-600" />
            )}
            Firebase 雲端狀態
          </h3>
          <div className="text-sm space-y-1.5 text-slate-600">
            <p>
              連線模式：
              <span
                className={`font-bold ${
                  isFirebaseConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {isFirebaseConfigured ? '已啟用 Firebase Auth + Firestore' : '本機隔離模式（未設定環境變數）'}
              </span>
            </p>
            <p>
              專案 ID：<code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{firebaseProjectId}</code>
            </p>
            <p>
              私人資料路徑：
              <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-xs">
                /users/{user.uid}/**
              </code>
            </p>
          </div>
        </section>

        <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck size={18} className="text-indigo-600" /> 目前登入帳號
          </h3>
          <div className="text-sm space-y-1.5 text-slate-600">
            <p>
              電子郵件：<strong>{user.email}</strong>
            </p>
            <p>
              身分識別：
              <span className="font-bold text-slate-900">
                {isProf ? '授權教授帳號（唯讀檢視共享範例）' : '一般使用者（私人空間擁有者）'}
              </span>
            </p>
            <p className="flex items-center gap-2">
              Email 驗證：
              {user.emailVerified ? (
                <span className="text-emerald-700 font-bold">已驗證</span>
              ) : (
                <span className="text-amber-700 font-bold">尚未驗證</span>
              )}
              {user.provider === 'firebase' && !user.emailVerified && (
                <button
                  onClick={() =>
                    runAction('verify', async () => {
                      await resendVerificationEmail();
                      showToast('已重新寄送驗證信，請至信箱查收。', 'success');
                    })
                  }
                  disabled={busyAction === 'verify'}
                  className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-lg font-bold hover:bg-indigo-100 flex items-center gap-1"
                >
                  <MailCheck size={13} /> 重寄驗證信
                </button>
              )}
            </p>
          </div>
          {isProf && !user.emailVerified && user.provider === 'firebase' && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>
                Firestore 安全規則強制驗證 <code className="font-mono">email_verified == true</code>，建議使用 Google 登入或完成信箱驗證，才能讀取雲端授權示範資料。
              </span>
            </div>
          )}
        </section>
      </div>

      {/* 獨立展示範例資料控制 */}
      <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <FlaskConical size={18} className="text-amber-600" /> 期末展示範例資料（獨立沙盒）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              範例資料與您的私人財務資料完全分離，任何載入或重置操作皆不會覆蓋私人資料。
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              dataMode === 'demo' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
            }`}
          >
            目前模式：{dataMode === 'demo' ? '展示範例' : '私人資料'}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onSwitchMode('private')}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold flex items-center gap-2"
          >
            <Lock size={15} /> 切換至我的私人資料
          </button>
          <button
            onClick={onLoadDemoSandbox}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold flex items-center gap-2 shadow-sm"
          >
            <FlaskConical size={15} /> 一鍵載入 / 重置 2026 展示範例
          </button>
        </div>
      </section>

      {/* 教授唯讀存取授權區 */}
      <section className="bg-white rounded-2xl p-6 border border-purple-100 shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Eye size={18} className="text-purple-600" /> 教授唯讀存取授權（{PROFESSOR_EMAIL}）
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            雲端獨立示範路徑：
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
              /sharedDemos/{SHARED_DEMO_DOC_ID}
            </code>
            。僅包含已標記 <code className="font-mono">isDemo: true</code> 之示範資料，絕不含私人資料。
          </p>
        </div>

        {sharedDemoDoc ? (
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 text-xs text-purple-900 space-y-1">
            <p className="font-bold">{sharedDemoDoc.title}</p>
            <p>發布者：{sharedDemoDoc.ownerEmail}</p>
            <p>授權唯讀名單：{sharedDemoDoc.allowedViewers.join(', ')}</p>
            <p>最後更新：{new Date(sharedDemoDoc.updatedAt).toLocaleString('zh-TW')}</p>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-500">
            {isFirebaseConfigured && user.provider === 'firebase'
              ? '目前尚未發布或尚未取得雲端授權示範資料。'
              : '尚未連線至 Firebase 雲端專案；完成 Firebase 設定後即可發布並授權教授跨裝置唯讀檢視。'}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            disabled={busyAction !== null || !isFirebaseConfigured || user.provider !== 'firebase'}
            onClick={() => runAction('refresh', onRefreshSharedDemo)}
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-40"
          >
            <RefreshCw size={15} /> 讀取雲端授權示範（唯讀）
          </button>

          {!isProf && (
            <button
              disabled={busyAction !== null || !isFirebaseConfigured || user.provider !== 'firebase'}
              onClick={() => runAction('publish', onPublishSharedDemo)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-40"
            >
              <Upload size={15} /> 發布目前範例資料給教授唯讀
            </button>
          )}

          {sharedDemoDoc && sharedDemoDoc.ownerUid === user.uid && (
            <button
              disabled={busyAction !== null}
              onClick={() => {
                if (confirm('確定要撤回雲端示範資料分享？教授將無法再讀取該份文件。')) {
                  runAction('delete', onDeleteSharedDemo);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold flex items-center gap-2 disabled:opacity-40"
            >
              <Trash2 size={15} /> 撤回分享
            </button>
          )}
        </div>
      </section>
    </div>
  );
};

export default Settings;
