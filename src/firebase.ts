import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface SignInResult {
  success: boolean;
  needsExternalBrowser?: boolean;
  standaloneUrl?: string;
  errorMessage?: string;
}

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string;
  isLine: boolean;
}

export function detectInAppBrowser(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return { isInApp: false, appName: '', isLine: false };
  }
  const ua = navigator.userAgent || '';
  if (/\bLine\//i.test(ua)) {
    return { isInApp: true, appName: 'LINE', isLine: true };
  }
  if (/FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua)) {
    return { isInApp: true, appName: 'Facebook', isLine: false };
  }
  if (/Instagram/i.test(ua)) {
    return { isInApp: true, appName: 'Instagram', isLine: false };
  }
  if (/Barcelona|Threads/i.test(ua)) {
    return { isInApp: true, appName: 'Threads', isLine: false };
  }
  if (/MicroMessenger/i.test(ua)) {
    return { isInApp: true, appName: 'WeChat', isLine: false };
  }
  if (/; wv\)/i.test(ua)) {
    return { isInApp: true, appName: 'App 內建瀏覽器', isLine: false };
  }
  return { isInApp: false, appName: '', isLine: false };
}

export function getStandaloneBrowserUrl(withLineExternalParam = false): string {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  if (withLineExternalParam) {
    standaloneUrl.searchParams.set('openExternalBrowser', '1');
  }
  return standaloneUrl.toString();
}

export async function signInWithGoogle(): Promise<SignInResult> {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return { success: false };
  }

  const inApp = detectInAppBrowser();
  if (inApp.isInApp) {
    const externalUrl = getStandaloneBrowserUrl(inApp.isLine);
    if (inApp.isLine && standaloneUrl.searchParams.get('openExternalBrowser') !== '1') {
      // LINE recognizes openExternalBrowser=1 and hands off to Chrome/Safari automatically
      window.location.href = externalUrl;
    }
    return {
      success: false,
      needsExternalBrowser: true,
      standaloneUrl: externalUrl,
      errorMessage: inApp.isLine
        ? 'LINE 內建瀏覽器不支援 Google 登入喔！若沒有自動跳轉，請點畫面右下角「⋮」→「以預設瀏覽器開啟」（Chrome／Safari）即可順利登入。'
        : `${inApp.appName} 內建瀏覽器不支援 Google 登入喔！請點選右上或右下角選單「以預設瀏覽器開啟」（Chrome／Safari），或點下方複製網址貼到瀏覽器開啟。`,
    };
  }

  if (window.self !== window.top) {
    return {
      success: false,
      needsExternalBrowser: true,
      standaloneUrl: standaloneUrl.toString(),
      errorMessage: '內嵌預覽視窗無法開啟 Google 登入視窗，請在新瀏覽器分頁開啟後登入。',
    };
  }

  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return { success: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      return {
        success: false,
        needsExternalBrowser: true,
        standaloneUrl: standaloneUrl.toString(),
        errorMessage:
          code === 'auth/unauthorized-domain'
            ? '此網域尚未完成登入網域同步，請稍候約 60 秒後重新整理，或於獨立瀏覽器分頁開啟。'
            : '瀏覽器阻擋或關閉了 Google 登入彈窗，請允許彈窗或於獨立瀏覽器分頁開啟。',
      };
    }
    return {
      success: false,
      errorMessage: err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試。',
    };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
