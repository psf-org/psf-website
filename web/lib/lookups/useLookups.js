"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { fetchLookups } from "./api";

let _cache = null;
let _inflight = null;

function shape(raw) {
  const roleMap = {};
  const deptMap = {};
  const posMap = {};
  (raw.roles || []).forEach((r) => (roleMap[r.code] = r.label || r.name));
  (raw.departments || []).forEach((d) => (deptMap[d.code] = d.name));
  (raw.positions || []).forEach((p) => (posMap[p.code] = p.name));
  return { ...raw, roleMap, deptMap, posMap };
}

export function useLookups() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(_cache);

  useEffect(() => {
    if (!accessToken || _cache) return;
    if (!_inflight) {
      _inflight = fetchLookups(accessToken)
        .then((raw) => {
          _cache = shape(raw);
          _inflight = null;
          return _cache;
        })
        .catch((e) => {
          _inflight = null;
          throw e;
        });
    }
    let cancelled = false;
    _inflight
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return {
    ready: !!data,
    roles: data?.roles || [],
    departments: data?.departments || [],
    positions: data?.positions || [],
    roleName: (code) => data?.roleMap?.[code] || code || "—",
    departmentName: (code) => data?.deptMap?.[code] || code || "—",
    positionName: (code) => data?.posMap?.[code] || code || "—",
  };
}
