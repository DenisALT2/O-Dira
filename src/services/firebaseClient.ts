import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import {
  FIRESTORE_QUOTA_TRIPPED_EVENT,
  FIRESTORE_QUOTA_WARNING,
  getFirestoreCircuitState,
  guardFirestoreWrite,
  isFirestoreCircuitOpen,
  isFirestoreQuotaError,
  subscribeFirestoreCircuit,
  tripFirestoreCircuit,
  type FirestoreCircuitState,
} from './firestoreCircuitBreaker';

export {
  FIRESTORE_QUOTA_TRIPPED_EVENT,
  FIRESTORE_QUOTA_WARNING,
  getFirestoreCircuitState,
  guardFirestoreWrite,
  isFirestoreCircuitOpen,
  isFirestoreQuotaError,
  subscribeFirestoreCircuit,
  tripFirestoreCircuit,
  type FirestoreCircuitState,
};

const env =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || 'AIzaSyA7I05Tl4yVXxNfZNy9RUDuhShP90O27Sk',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || 'dira-792c7.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || 'dira-792c7',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || 'dira-792c7.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '204667638475',
  appId: env.VITE_FIREBASE_APP_ID?.trim() || '1:204667638475:web:745cc725cb1adb206e814e',
};

let appInstance: FirebaseApp;
if (getApps().length > 0) {
  appInstance = getApps()[0];
} else {
  appInstance = initializeApp(firebaseConfig);
}

const explicitDatabaseId = env.VITE_FIREBASE_DATABASE_ID?.trim();

export const firebaseApp: FirebaseApp = appInstance;
export const db: Firestore = explicitDatabaseId
  ? getFirestore(appInstance, explicitDatabaseId)
  : getFirestore(appInstance);
export const auth: Auth = getAuth(appInstance);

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
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isFirestoreQuotaError(error)) {
    tripFirestoreCircuit(error);
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || isFirestoreCircuitOpen()) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      tripFirestoreCircuit(error);
      return;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Cliente Firebase offline no momento; operando com armazenamento local.');
    }
  }
}

// Connection checks run on demand only to avoid unnecessary Firestore quota reads on load.
