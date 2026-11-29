"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import * as authApi from "@/lib/auth/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshTimerRef = useRef(null);

  const scheduleRefresh = useCallback((expiresInSec) => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const ms = Math.max((expiresInSec - 60) * 1000, 5000);
    refreshTimerRef.current = setTimeout(async () => {
      try {
        const data = await authApi.refresh();
        setAccessToken(data.access_token);
        scheduleRefresh(data.expires_in);
        authApi.getMe(data.access_token).then(setUser).catch(() => {});
      } catch {
        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        setUser(null);
        setAccessToken(null);
      }
    }, ms);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const data = await authApi.refresh();
        const u = await authApi.getMe(data.access_token);
        setAccessToken(data.access_token);
        setUser(u);
        scheduleRefresh(data.expires_in);
      } catch {
        setUser(null);
        setAccessToken(null);
      } finally {
        setIsLoading(false);
      }
    })();
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [scheduleRefresh]);

  const login = useCallback(
    async (email, password) => {
      const data = await authApi.login(email, password);
      setAccessToken(data.access_token);
      setUser(data.user);
      scheduleRefresh(data.expires_in);
      return data;
    },
    [scheduleRefresh],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {}
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    setUser(null);
    setAccessToken(null);
    // Full navigation rather than router.push, so middleware re-evaluates
    // against the cleared cookie jar instead of a cached client route.
    window.location.replace("/login");
  }, []);

  const renewToken = useCallback(async () => {
    try {
      const data = await authApi.refresh();
      setAccessToken(data.access_token);
      scheduleRefresh(data.expires_in);
      return data.access_token;
    } catch {
      return null;
    }
  }, [scheduleRefresh]);

  const reloadUser = useCallback(async () => {
    if (!accessToken) return null;
    const u = await authApi.getMe(accessToken);
    setUser(u);
    return u;
  }, [accessToken]);

  const changePassword = useCallback(
    async (currentPwd, newPwd) => {
      if (!accessToken) throw new Error("Not authenticated");
      await authApi.changePassword(accessToken, currentPwd, newPwd);
      setUser((u) => ({ ...u, must_change_password: false }));
    },
    [accessToken],
  );

  return (
    <AuthContext.Provider
      value={{ user, accessToken, isLoading, login, logout, changePassword, renewToken, reloadUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
