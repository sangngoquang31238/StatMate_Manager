import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

export interface FirebaseEnvStatus {
  isConfigured: boolean;
  missingKeys: string[];
  projectId: string | null;
  databaseId: string;
  authDomain: string | null;
  googleSignInEnabled: boolean;
  configSource: 'env' | 'applet-config' | 'none';
}

const resolvedConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || firebaseAppletConfig.apiKey || '',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || firebaseAppletConfig.authDomain || '',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || firebaseAppletConfig.projectId || '',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ||
    firebaseAppletConfig.storageBucket ||
    '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    firebaseAppletConfig.messagingSenderId ||
    '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || firebaseAppletConfig.appId || '',
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    firebaseAppletConfig.firestoreDatabaseId ||
    '',
};

export function getFirebaseEnvStatus(): FirebaseEnvStatus {
  const missingKeys: string[] = [];
  if (!resolvedConfig.apiKey) missingKeys.push('VITE_FIREBASE_API_KEY');
  if (!resolvedConfig.authDomain) missingKeys.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!resolvedConfig.projectId) missingKeys.push('VITE_FIREBASE_PROJECT_ID');
  if (!resolvedConfig.appId) missingKeys.push('VITE_FIREBASE_APP_ID');

  const usingEnv = Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim());

  return {
    isConfigured: missingKeys.length === 0,
    missingKeys,
    projectId: resolvedConfig.projectId || null,
    databaseId: resolvedConfig.firestoreDatabaseId || '(default)',
    authDomain: resolvedConfig.authDomain || null,
    googleSignInEnabled: import.meta.env.VITE_FIREBASE_ENABLE_GOOGLE_SIGNIN !== 'false',
    configSource: missingKeys.length === 0 ? (usingEnv ? 'env' : 'applet-config') : 'none',
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;
let connectionTested = false;

if (getFirebaseEnvStatus().isConfigured) {
  appInstance =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          apiKey: resolvedConfig.apiKey,
          authDomain: resolvedConfig.authDomain,
          projectId: resolvedConfig.projectId,
          storageBucket: resolvedConfig.storageBucket || undefined,
          messagingSenderId: resolvedConfig.messagingSenderId || undefined,
          appId: resolvedConfig.appId,
        });
  authInstance = getAuth(appInstance);
  /* Pass firestoreDatabaseId explicitly to connect to the provisioned named database */
  dbInstance =
    resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(appInstance, resolvedConfig.firestoreDatabaseId)
      : getFirestore(appInstance);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
}

export const app = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const googleProvider = googleProviderInstance;

export async function testConnection(): Promise<void> {
  if (!dbInstance || connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  googleProvider: GoogleAuthProvider;
} | null {
  if (!appInstance || !authInstance || !dbInstance || !googleProviderInstance) {
    return null;
  }
  return {
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    googleProvider: googleProviderInstance,
  };
}
