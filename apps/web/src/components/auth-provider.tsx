'use client';

import { apiErrorResponseSchema } from '@nivara/validation';
import {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useState,
  type ReactNode,
} from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';

async function syncCustomerRecord(
  apiBaseUrl: string,
  idToken: string,
): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/auth/session`, {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}` },
    cache: 'no-store',
  });
  if (response.ok) return;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const parsedError = apiErrorResponseSchema.safeParse(payload);
  throw new Error(
    parsedError.success
      ? `${parsedError.data.error.message} (request ID: ${parsedError.data.meta.requestId})`
      : `Customer account sync failed (${response.status}).`,
  );
}

interface AuthState {
  user: User | null;
  idToken: string | null;
  displayName: string | null;
  setDisplayName: (displayName: string | null) => void;
  syncError: string | null;
  retrySync: () => void;
  isReady: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [syncAttempt, setSyncAttempt] = useState(0);

  const retrySync = useCallback(() => {
    setSyncError(null);
    setIsReady(false);
    setSyncAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let revision = 0;
    let lastObservedUid: string | null = null;
    try {
      const { auth, apiBaseUrl } = getFirebaseAuth();
      const unsubscribe = onIdTokenChanged(
        auth,
        (currentUser) => {
          const currentRevision = ++revision;
          const currentUid = currentUser?.uid ?? null;
          const userChanged = currentUid !== lastObservedUid;
          const shouldSyncCustomer = Boolean(currentUid && userChanged);
          lastObservedUid = currentUid;
          if (userChanged) {
            setIdToken(null);
            setSyncError(null);
            setIsReady(false);
          }
          setUser(currentUser);
          setDisplayName(currentUser?.displayName ?? null);
          void (async () => {
            try {
              const token = currentUser
                ? await currentUser.getIdToken()
                : null;
              if (!active || currentRevision !== revision) return;
              if (token && currentUser && shouldSyncCustomer) {
                try {
                  await syncCustomerRecord(apiBaseUrl, token);
                  if (!active || currentRevision !== revision) return;
                  setSyncError(null);
                } catch (syncError) {
                  lastObservedUid = null;
                  const message =
                    syncError instanceof Error
                      ? syncError.message
                      : 'Customer account sync failed.';
                  setSyncError(message);
                }
              }
              if (!active || currentRevision !== revision) return;
              setIdToken(token);
              setIsReady(true);
            } catch (authError) {
              if (!active || currentRevision !== revision) return;
              console.error('Could not refresh the Firebase ID token.', authError);
              setIdToken(null);
              setSyncError(
                authError instanceof Error
                  ? authError.message
                  : 'Could not refresh the Firebase ID token.',
              );
              setIsReady(true);
            }
          })();
        },
        (authError) => {
          if (!active) return;
          console.error('Could not read the Firebase sign-in state.', authError);
          setUser(null);
          setIdToken(null);
          setDisplayName(null);
          setSyncError(authError.message);
          setIsReady(true);
        },
      );
      return () => {
        active = false;
        unsubscribe();
      };
    } catch (configurationError) {
      console.error(
        'Could not initialize Firebase authentication.',
        configurationError,
      );
      setIsReady(true);
      setSyncError(
        configurationError instanceof Error
          ? configurationError.message
          : 'Could not initialize Firebase authentication.',
      );
      return () => {
        active = false;
      };
    }
  }, [syncAttempt]);

  return (
    <AuthContext.Provider
      value={{
        user,
        idToken,
        displayName,
        setDisplayName,
        syncError,
        retrySync,
        isReady,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
