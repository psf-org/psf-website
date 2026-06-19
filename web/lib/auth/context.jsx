"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import * as authApi from "@/lib/auth/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [bootError, setBootError] = useState(null);
  const refreshTimerRef = useRef(null);
  const router = useRouter();

  const scheduleRefresh = useCallback((expiresInSec) => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const ms = Math.max((expiresInSec - 60) * 1000, 5000);
    refreshTimerRef.current = setTimeout(async () => {
      try {
        const data = await authApi.refresh();
        setAccessToken(data.access_token);
        scheduleRefresh(data.expires_in);
      } catch {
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
      if (data.requires_otp) {
        return data;
      }
      setAccessToken(data.access_token);
      setUser(data.user);
      scheduleRefresh(data.expires_in);
      return data;
    },
    [scheduleRefresh],
  );

  const verifyOtp = useCallback(
    async (ticket, code) => {
      const data = await authApi.otpVerify(ticket, code);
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
    router.push("/login");
  }, [router]);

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
      value={{
        user,
        accessToken,
        isLoading,
        bootError,
        login,
        logout,
        changePassword,
      }}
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
