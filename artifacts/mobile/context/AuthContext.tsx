import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from "react";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

interface User {
  id: number;
  googleId?: string | null;
  email: string;
  name: string;
  avatar?: string | null;
  hasUnpaidPenalties: boolean;
  createdAt?: string | null;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

setBaseUrl(API_BASE);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  useEffect(() => {
    setAuthTokenGetter(() => token);
  }, [token]);

  async function loadStoredAuth() {
    try {
      const [storedToken, storedUser] = await Promise.all([
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem(USER_KEY),
      ]);

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        // Refresh user data in background
        refreshUserWithToken(storedToken).catch(() => {});
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshUserWithToken(t: string) {
    try {
      const resp = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (resp.ok) {
        const freshUser: User = await resp.json();
        setUser(freshUser);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(freshUser));
      }
    } catch {
      // ignore
    }
  }

  async function signIn(idToken: string) {
    const resp = await fetch(`${API_BASE}/api/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ error: "Sign in failed" }));
      throw new Error(err.error || "Sign in failed");
    }

    const data = await resp.json();
    const { token: newToken, user: newUser } = data;

    setToken(newToken);
    setUser(newUser);

    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, newToken),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(newUser)),
    ]);
  }

  async function signOut() {
    setToken(null);
    setUser(null);
    await Promise.all([
      AsyncStorage.removeItem(TOKEN_KEY),
      AsyncStorage.removeItem(USER_KEY),
    ]);
  }

  async function refreshUser() {
    if (token) {
      await refreshUserWithToken(token);
    }
  }

  const value = useMemo(
    () => ({ user, token, isLoading, signIn, signOut, refreshUser }),
    [user, token, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
