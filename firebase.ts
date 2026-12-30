import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

/**
 * Firebase 初始化設定
 *
 * 所有設定值皆透過 Vite 環境變數 (VITE_FIREBASE_*) 載入，
 * 避免在程式碼中寫死真實專案憑證或私人金鑰。
 * 請於本機建立 .env.local，或在 GitHub Actions Secrets 設定對應環境變數。
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const hasPlaceholder = (val: string) =>
  !val ||
  val.startsWith('YOUR_') ||
  val.includes('placeholder') ||
  val.trim().length === 0;

export const isFirebaseConfigured: boolean =
  !hasPlaceholder(firebaseConfig.apiKey) &&
  !hasPlaceholder(firebaseConfig.authDomain) &&
  !hasPlaceholder(firebaseConfig.projectId) &&
  !hasPlaceholder(firebaseConfig.appId);

export const firebaseProjectId: string = isFirebaseConfigured
  ? firebaseConfig.projectId
  : '未設定（本機模式）';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let firebaseInitError: string | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    firebaseInitError = err instanceof Error ? err.message : 'Firebase 初始化失敗';
    console.warn('Firebase 初始化失敗，將回退至本機隔離模式：', err);
    app = null;
    auth = null;
    db = null;
    googleProvider = null;
  }
}

export { app, auth, db, googleProvider, firebaseInitError };
