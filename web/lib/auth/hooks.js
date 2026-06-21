"use client";

import { useAuth } from "@/lib/auth/context";

export function useHasPrivilege(name) {
  const { user } = useAuth();
  if (!user) return false;
  return Array.isArray(user.privileges) && user.privileges.includes(name);
}

export function useHasAnyPrivilege(...names) {
  const { user } = useAuth();
  if (!user || !Array.isArray(user.privileges)) return false;
  return names.some((n) => user.privileges.includes(n));
}

export function useHasRole(...codes) {
  const { user } = useAuth();
  if (!user) return false;
  return codes.includes(user.role_code);
}
