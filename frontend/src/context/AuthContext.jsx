import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authApi from "../services/auth.service.js";
import { connectSocket, disconnectSocket } from "../services/socket.js";
import { disablePushForThisDevice, syncPushToken } from "../services/firebase.js";
import { clearCache } from "../utils/cache.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // session: { user, provider?, worker? } | null
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | authenticated | guest

  const refresh = useCallback(async () => {
    try {
      const data = await authApi.fetchMe();
      setSession(data);
      setStatus("authenticated");
      return data;
    } catch {
      setSession(null);
      setStatus("guest");
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live updates while signed in. Reconnect after login so the socket uses the new session cookie.
  const userId = session?.user?.id;
  useEffect(() => {
    clearCache(); // never show one account's cached lists to another
    if (!userId) return undefined;
    connectSocket();
    syncPushToken().catch(() => {}); // refresh this browser's push token if alerts are already allowed
    return () => disconnectSocket();
  }, [userId]);

  const login = useCallback(
    async (credentials) => {
      await authApi.login(credentials);
      return refresh();
    },
    [refresh],
  );

  const register = useCallback(
    async (role, body) => {
      await (role === "PROVIDER" ? authApi.registerProvider(body) : authApi.registerCustomer(body));
      return refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    try {
      await disablePushForThisDevice(); // while still signed in
      await authApi.logout();
    } finally {
      setSession(null);
      setStatus("guest");
    }
  }, []);

  const value = useMemo(
    () => ({
      status,
      user: session?.user ?? null,
      provider: session?.provider ?? null,
      worker: session?.worker ?? null,
      setSession,
      login,
      register,
      logout,
      refresh,
    }),
    [status, session, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
