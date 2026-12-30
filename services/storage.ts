import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import {
  SharedDemoDocument,
  UserProfile,
  WorkspaceData,
} from '../types';
import {
  DEFAULT_MARKET_SETTINGS,
  PROFESSOR_EMAIL,
  SHARED_DEMO_DOC_ID,
} from '../constants';
import { createDemoWorkspaceData, createEmptyWorkspaceData } from '../utils/demoData';

const SUBCOLLECTIONS = [
  'accounts',
  'transactions',
  'budgets',
  'goals',
  'stockTrades',
  'fxAssets',
  'installments',
] as const;

type SubcollectionName = (typeof SUBCOLLECTIONS)[number];

const privateCacheKey = (uid: string) => `ww_v2_private_${uid}`;
const demoSandboxKey = (uid: string) => `ww_v2_demo_sandbox_${uid}`;

const normalizeWorkspace = (raw: Partial<WorkspaceData> | null | undefined): WorkspaceData => {
  const empty = createEmptyWorkspaceData();
  if (!raw) return empty;
  return {
    accounts: Array.isArray(raw.accounts) ? raw.accounts : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    budgets: Array.isArray(raw.budgets) ? raw.budgets : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    stockTrades: Array.isArray(raw.stockTrades) ? raw.stockTrades : [],
    fxAssets: Array.isArray(raw.fxAssets) && raw.fxAssets.length > 0 ? raw.fxAssets : empty.fxAssets,
    installments: Array.isArray(raw.installments) ? raw.installments : [],
    marketSettings: {
      fxRates: {
        ...DEFAULT_MARKET_SETTINGS.fxRates,
        ...(raw.marketSettings?.fxRates || {}),
      },
      stockPrices: {
        ...DEFAULT_MARKET_SETTINGS.stockPrices,
        ...(raw.marketSettings?.stockPrices || {}),
      },
      updatedAt: raw.marketSettings?.updatedAt || DEFAULT_MARKET_SETTINGS.updatedAt,
      sourceNote: raw.marketSettings?.sourceNote || DEFAULT_MARKET_SETTINGS.sourceNote,
    },
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
};

/**
 * 讀取使用者的私人財務資料（僅限 uid === user.uid 的路徑 /users/{uid}/...）
 */
export const loadPrivateWorkspace = async (user: UserProfile): Promise<WorkspaceData> => {
  if (isFirebaseConfigured && db && user.provider === 'firebase') {
    const userRef = doc(db, 'users', user.uid);
    const result: Partial<WorkspaceData> = {};

    await Promise.all(
      SUBCOLLECTIONS.map(async (colName) => {
        const snap = await getDocs(collection(db!, 'users', user.uid, colName));
        (result as Record<SubcollectionName, unknown[]>)[colName] = snap.docs.map((d) => d.data());
      })
    );

    const marketSnap = await getDoc(doc(db, 'users', user.uid, 'settings', 'market'));
    if (marketSnap.exists()) {
      result.marketSettings = marketSnap.data() as WorkspaceData['marketSettings'];
    }

    const profileSnap = await getDoc(userRef);
    if (!profileSnap.exists()) {
      await setDoc(
        userRef,
        {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    const normalized = normalizeWorkspace(result);
    localStorage.setItem(privateCacheKey(user.uid), JSON.stringify(normalized));
    return normalized;
  }

  // 本機隔離模式
  try {
    const raw = localStorage.getItem(privateCacheKey(user.uid));
    if (raw) {
      return normalizeWorkspace(JSON.parse(raw));
    }
  } catch {
    // 忽略損壞的快取
  }
  return createEmptyWorkspaceData();
};

/**
 * 同步特定私人集合至 Firestore（並清除已刪除的文件）
 */
const syncSubcollection = async (
  uid: string,
  colName: SubcollectionName,
  items: { id: string }[]
): Promise<void> => {
  if (!db) return;
  const colRef = collection(db, 'users', uid, colName);
  const existingSnap = await getDocs(colRef);
  const incomingIds = new Set(items.map((item) => item.id));

  const batch = writeBatch(db);
  existingSnap.docs.forEach((existingDoc) => {
    if (!incomingIds.has(existingDoc.id)) {
      batch.delete(existingDoc.ref);
    }
  });

  items.forEach((item) => {
    const cleanItem = Object.fromEntries(
      Object.entries({ ...item, userId: uid }).filter(([, v]) => v !== undefined)
    );
    batch.set(doc(colRef, item.id), cleanItem);
  });

  await batch.commit();
};

/**
 * 儲存使用者的私人財務資料至 Firestore (/users/{uid}/...) 及本機快取
 */
export const savePrivateWorkspace = async (
  user: UserProfile,
  data: WorkspaceData
): Promise<void> => {
  const payload: WorkspaceData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(privateCacheKey(user.uid), JSON.stringify(payload));

  if (isFirebaseConfigured && db && user.provider === 'firebase') {
    await Promise.all([
      syncSubcollection(user.uid, 'accounts', payload.accounts),
      syncSubcollection(user.uid, 'transactions', payload.transactions),
      syncSubcollection(user.uid, 'budgets', payload.budgets),
      syncSubcollection(user.uid, 'goals', payload.goals),
      syncSubcollection(user.uid, 'stockTrades', payload.stockTrades),
      syncSubcollection(user.uid, 'fxAssets', payload.fxAssets),
      syncSubcollection(user.uid, 'installments', payload.installments),
      setDoc(doc(db, 'users', user.uid, 'settings', 'market'), payload.marketSettings),
      setDoc(
        doc(db, 'users', user.uid),
        {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          updatedAt: payload.updatedAt,
        },
        { merge: true }
      ),
    ]);
  }
};

/**
 * 本機獨立示範沙盒（不會覆蓋私人資料）
 */
export const loadDemoSandbox = (uid: string): WorkspaceData => {
  try {
    const raw = localStorage.getItem(demoSandboxKey(uid));
    if (raw) {
      return normalizeWorkspace(JSON.parse(raw));
    }
  } catch {
    // fallback to default demo
  }
  const fresh = createDemoWorkspaceData('demo-sandbox');
  localStorage.setItem(demoSandboxKey(uid), JSON.stringify(fresh));
  return fresh;
};

export const saveDemoSandbox = (uid: string, data: WorkspaceData): void => {
  const payload: WorkspaceData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(demoSandboxKey(uid), JSON.stringify(payload));
};

export const resetDemoSandbox = (uid: string): WorkspaceData => {
  const fresh = createDemoWorkspaceData('demo-sandbox');
  localStorage.setItem(demoSandboxKey(uid), JSON.stringify(fresh));
  return fresh;
};

/**
 * 發布獨立示範資料至 /sharedDemos/final-project-demo 供教授 willy117@gmail.com 唯讀存取。
 * 絕不讀取或上傳使用者的私人財務資料！
 */
export const publishSharedDemoForProfessor = async (
  user: UserProfile,
  demoData: WorkspaceData
): Promise<SharedDemoDocument> => {
  if (!isFirebaseConfigured || !db || user.provider !== 'firebase') {
    throw new Error('需先設定並登入 Firebase 帳號，才能發布雲端授權示範資料。');
  }

  // 強制標記每一筆資料為範例，並移除私人 userId 改為 'demo-sandbox'
  const sanitizedSnapshot: WorkspaceData = {
    accounts: demoData.accounts.map((a) => ({ ...a, userId: 'demo-sandbox', isDemo: true })),
    transactions: demoData.transactions.map((t) => ({ ...t, userId: 'demo-sandbox', isDemo: true })),
    budgets: demoData.budgets.map((b) => ({ ...b, userId: 'demo-sandbox', isDemo: true })),
    goals: demoData.goals.map((g) => ({ ...g, userId: 'demo-sandbox', isDemo: true })),
    stockTrades: demoData.stockTrades.map((s) => ({ ...s, userId: 'demo-sandbox', isDemo: true })),
    fxAssets: demoData.fxAssets.map((f) => ({ ...f, userId: 'demo-sandbox', isDemo: true })),
    installments: demoData.installments.map((i) => ({ ...i, userId: 'demo-sandbox', isDemo: true })),
    marketSettings: { ...demoData.marketSettings },
    updatedAt: new Date().toISOString(),
  };

  const sharedDoc: SharedDemoDocument = {
    id: SHARED_DEMO_DOC_ID,
    ownerUid: user.uid,
    ownerEmail: user.email,
    title: 'FinTech 期末作業展示範例資料（2026）',
    description:
      '此文件為獨立授權之示範資料集，與學生私人財務資料完全隔離，僅供授權教授唯讀檢視。',
    isDemo: true,
    allowedViewers: [PROFESSOR_EMAIL.toLowerCase()],
    updatedAt: sanitizedSnapshot.updatedAt,
    snapshot: sanitizedSnapshot,
  };

  await setDoc(doc(db, 'sharedDemos', SHARED_DEMO_DOC_ID), sharedDoc);
  return sharedDoc;
};

/**
 * 教授（或建立者）讀取已授權之獨立示範資料（唯讀）
 */
export const loadSharedDemo = async (user: UserProfile): Promise<SharedDemoDocument | null> => {
  if (!isFirebaseConfigured || !db || user.provider !== 'firebase') {
    return null;
  }
  const snap = await getDoc(doc(db, 'sharedDemos', SHARED_DEMO_DOC_ID));
  if (!snap.exists()) return null;
  const data = snap.data() as SharedDemoDocument;
  return {
    ...data,
    snapshot: normalizeWorkspace(data.snapshot),
  };
};

/**
 * 移除已發布之雲端示範資料（僅限 ownerUid）
 */
export const deleteSharedDemo = async (user: UserProfile): Promise<void> => {
  if (!isFirebaseConfigured || !db || user.provider !== 'firebase') {
    throw new Error('需先登入 Firebase 帳號。');
  }
  await deleteDoc(doc(db, 'sharedDemos', SHARED_DEMO_DOC_ID));
};
