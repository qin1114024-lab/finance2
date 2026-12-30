import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  sendEmailVerification,
  User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase';
import { UserProfile } from '../types';
import { getLocalUidFromEmail } from '../utils/finance';

const LOCAL_USER_KEY = 'ww_v2_local_session';

export const mapFirebaseUser = (fbUser: User): UserProfile => ({
  uid: fbUser.uid,
  email: (fbUser.email || '').toLowerCase(),
  displayName: fbUser.displayName || fbUser.email?.split('@')[0] || '使用者',
  emailVerified: fbUser.emailVerified,
  provider: 'firebase',
});

export const translateAuthError = (error: unknown): string => {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return '電子郵件格式不正確。';
    case 'auth/user-disabled':
      return '此帳號已被停用，請聯繫管理員。';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '電子郵件或密碼錯誤。';
    case 'auth/email-already-in-use':
      return '此電子郵件已被註冊。';
    case 'auth/weak-password':
      return '密碼強度不足，請至少輸入 6 個字元。';
    case 'auth/too-many-requests':
      return '嘗試次數過多，請稍後再試。';
    case 'auth/popup-closed-by-user':
      return '已取消 Google 登入視窗。';
    case 'auth/network-request-failed':
      return '網路連線失敗，請檢查網路狀態。';
    case 'auth/unauthorized-domain':
      return '目前網域尚未加入 Firebase Authentication 授權網域清單。';
    default:
      return error instanceof Error ? error.message : '登入或註冊失敗，請稍後再試。';
  }
};

export const loginWithEmail = async (email: string, password: string): Promise<UserProfile> => {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || password.length < 6) {
    throw new Error('請輸入有效的電子郵件及至少 6 位密碼。');
  }

  if (isFirebaseConfigured && auth) {
    const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    return mapFirebaseUser(cred.user);
  }

  // 本機開發/展示模式回退（未設定 Firebase 環境變數時）
  const localProfile: UserProfile = {
    uid: getLocalUidFromEmail(normalizedEmail),
    email: normalizedEmail,
    displayName: normalizedEmail.split('@')[0],
    emailVerified: false,
    provider: 'local',
  };
  localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(localProfile));
  return localProfile;
};

export const registerWithEmail = async (
  name: string,
  email: string,
  password: string
): Promise<{ user: UserProfile; verificationSent: boolean }> => {
  const trimmedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!trimmedName || !normalizedEmail || password.length < 6) {
    throw new Error('請填寫姓名、電子郵件及至少 6 位密碼。');
  }

  if (isFirebaseConfigured && auth) {
    const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    await updateProfile(cred.user, { displayName: trimmedName });
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    return {
      user: {
        uid: cred.user.uid,
        email: normalizedEmail,
        displayName: trimmedName,
        emailVerified: cred.user.emailVerified,
        provider: 'firebase',
      },
      verificationSent,
    };
  }

  const localProfile: UserProfile = {
    uid: getLocalUidFromEmail(normalizedEmail),
    email: normalizedEmail,
    displayName: trimmedName,
    emailVerified: false,
    provider: 'local',
  };
  localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(localProfile));
  return { user: localProfile, verificationSent: false };
};

export const loginWithGoogle = async (): Promise<UserProfile> => {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error('尚未設定 Firebase 環境變數，暫時無法使用 Google 雲端登入。');
  }
  const cred = await signInWithPopup(auth, googleProvider);
  return mapFirebaseUser(cred.user);
};

export const resendVerificationEmail = async (): Promise<void> => {
  if (!auth?.currentUser) {
    throw new Error('請先登入 Firebase 帳號。');
  }
  await sendEmailVerification(auth.currentUser);
};

export const getStoredLocalUser = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed?.uid || !parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const logoutUser = async (): Promise<void> => {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  }
  localStorage.removeItem(LOCAL_USER_KEY);
};
