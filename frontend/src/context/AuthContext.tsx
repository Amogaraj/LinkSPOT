import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { AuthUser } from '@/types/auth';
import {
  fetchCurrentUser,
  signInWithFirebaseToken,
  signOut as apiSignOut,
} from '@/services/authApi';
import {
  auth,
  isFirebaseConfigured,
  isGoogleAuthInProgress,
  signOutFirebase,
} from '@/services/firebase';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetchCurrentUser();
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Monitor Firebase auth state & keep existing registered backend session synchronized
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !user && !isGoogleAuthInProgress()) {
        try {
          const token = await fbUser.getIdToken();
          const res = await signInWithFirebaseToken(token, 'signin');
          setUser(res.user);
        } catch {
          await signOutFirebase();
        }
      }
    });
    return () => unsubscribe();
  }, [user]);

  const logout = useCallback(async () => {
    try {
      await Promise.all([apiSignOut(), signOutFirebase()]);
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, setUser, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
};
