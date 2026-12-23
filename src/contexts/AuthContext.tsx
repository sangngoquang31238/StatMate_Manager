import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirebaseEnvStatus, getFirebaseServices } from '../lib/firebase';
import { bootstrapOwnerAdminRole, fetchAdminRole } from '../services/managerApi';
import type { AdminRoleRecord } from '../types/schema';

export type AuthGateStatus =
  | 'not_configured'
  | 'loading'
  | 'unauthenticated'
  | 'verifying_role'
  | 'authorized'
  | 'unauthorized'
  | 'error';

const BOOTSTRAPPED_OWNER_EMAIL = 'sang.ngoquang.31@gmail.com';

interface AuthContextValue {
  status: AuthGateStatus;
  user: User | null;
  adminRole: AdminRoleRecord | null;
  errorMessage: string | null;
  isConfigured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  recheckRole: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const envStatus = useMemo(() => getFirebaseEnvStatus(), []);
  const [status, setStatus] = useState<AuthGateStatus>(
    envStatus.isConfigured ? 'loading' : 'not_configured',
  );
  const [user, setUser] = useState<User | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const verifyUserRole = async (currentUser: User) => {
    setStatus('verifying_role');
    setErrorMessage(null);
    try {
      let record = await fetchAdminRole(currentUser.uid);
      if (
        !record &&
        currentUser.emailVerified &&
        currentUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL
      ) {
        // Server-side firestore.rules strictly verifies email_verified and exact owner email.
        record = await bootstrapOwnerAdminRole(currentUser.uid);
      }

      if (record && record.role === 'manager' && record.enabled === true) {
        setAdminRole(record);
        setStatus('authorized');
      } else {
        setAdminRole(record);
        setStatus('unauthorized');
        setErrorMessage(
          'Tài khoản này chưa được cấp quyền Manager hợp lệ hoặc đang bị vô hiệu hóa trong bộ sưu tập bảo vệ admin_roles.',
        );
      }
    } catch (err) {
      setAdminRole(null);
      setStatus('unauthorized');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Không thể xác minh quyền quản trị cho tài khoản hiện tại.',
      );
    }
  };

  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      setStatus('not_configured');
      return;
    }

    const unsubscribe = onAuthStateChanged(
      services.auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        if (!firebaseUser) {
          setAdminRole(null);
          setErrorMessage(null);
          setStatus('unauthenticated');
          return;
        }
        void verifyUserRole(firebaseUser);
      },
      (error) => {
        setErrorMessage(error.message);
        setStatus('error');
      },
    );

    return () => unsubscribe();
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase chưa được cấu hình.');
    setErrorMessage(null);
    await signInWithEmailAndPassword(services.auth, email.trim(), password);
  };

  const signInWithGoogle = async () => {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase chưa được cấu hình.');
    setErrorMessage(null);
    await signInWithPopup(services.auth, services.googleProvider);
  };

  const resetPassword = async (email: string) => {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase chưa được cấu hình.');
    await sendPasswordResetEmail(services.auth, email.trim());
  };

  const signOut = async () => {
    const services = getFirebaseServices();
    if (!services) return;
    await firebaseSignOut(services.auth);
    setAdminRole(null);
    setUser(null);
    setErrorMessage(null);
    setStatus('unauthenticated');
  };

  const recheckRole = async () => {
    if (user) {
      await verifyUserRole(user);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        adminRole,
        errorMessage,
        isConfigured: envStatus.isConfigured,
        signInWithEmail,
        signInWithGoogle,
        resetPassword,
        signOut,
        recheckRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider.');
  }
  return ctx;
}
