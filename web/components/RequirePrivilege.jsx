"use client";

import { useHasPrivilege, useHasRole } from "@/lib/auth/hooks";

export function RequirePrivilege({ name, children, fallback = null }) {
  return useHasPrivilege(name) ? children : fallback;
}

export function RequireRole({ codes, children, fallback = null }) {
  return useHasRole(...codes) ? children : fallback;
}
