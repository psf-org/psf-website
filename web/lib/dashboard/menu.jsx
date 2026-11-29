"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/context";

const MenuContext = createContext({ groups: [], loading: true, flat: [] });

export function MenuProvider({ children }) {
  const api = useApi();
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const privKey = (user?.privileges || []).join(",");

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api("/api/v1/me/menu")
      .then((d) => alive && setGroups(d.groups || []))
      .catch(() => alive && setGroups([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [user?.user_id, user?.role_code, privKey]);

  const flat = useMemo(() => groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label, groupKey: g.key }))), [groups]);
  return <MenuContext.Provider value={{ groups, loading, flat }}>{children}</MenuContext.Provider>;
}

export const useMenu = () => useContext(MenuContext);

export function matchItem(flat, pathname) {
  let best = null;
  for (const i of flat) {
    if (pathname === i.href || pathname.startsWith(`${i.href}/`)) {
      if (!best || i.href.length > best.href.length) best = i;
    }
  }
  return best;
}
