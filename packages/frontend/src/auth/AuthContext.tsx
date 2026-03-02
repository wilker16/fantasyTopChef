import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  getCurrentUser,
  fetchAuthSession,
  signInWithRedirect,
  signOut,
  type AuthUser,
} from 'aws-amplify/auth';

interface AuthState {
  user: AuthUser | null;
  idToken: string | null;
  isLoading: boolean;
  isAdmin: boolean;
  displayName: string;
  signIn: () => void;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [displayName, setDisplayName] = useState('');

  const loadSession = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser();
      const session = await fetchAuthSession();
      const token = session.tokens?.idToken?.toString() ?? null;
      const payload = session.tokens?.idToken?.payload;
      const adminClaim = payload?.['custom:isAdmin'];
      const name = (payload?.['name'] as string | undefined)?.trim()
        ?? (payload?.['email'] as string | undefined)
        ?? currentUser.username;

      setUser(currentUser);
      setIdToken(token);
      setIsAdmin(adminClaim === 'true' || adminClaim === true);
      setDisplayName(name);
    } catch {
      setUser(null);
      setIdToken(null);
      setIsAdmin(false);
      setDisplayName('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleSignIn = () => {
    // Redirects to Cognito Hosted UI (email/password sign-in + sign-up)
    signInWithRedirect();
  };

  const handleSignOut = async () => {
    await signOut();
    setUser(null);
    setIdToken(null);
    setIsAdmin(false);
    setDisplayName('');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        idToken,
        isLoading,
        isAdmin,
        displayName,
        signIn: handleSignIn,
        signOut: handleSignOut,
        refreshSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthState => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
