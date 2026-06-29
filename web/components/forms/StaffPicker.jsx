"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { searchStaff } from "@/lib/admin/clusters/api";

/**
 * Autocomplete picker for PSF staff accounts.
 * Returns the selected staff user_id (number) via onChange.
 *
 * Props:
 *   value: current user_id (number | null)
 *   onChange: (user_id: number | null, snapshot: {name, email, position} | null) => void
 *   placeholder: optional placeholder text
 */
export default function StaffPicker({
  value,
  onChange,
  placeholder = "Search PSF staff…",
}) {
  const { accessToken } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const debounceRef = useRef(null);
  const containerRef = useRef(null);

  // Fetch initial display name if value is set but selected isn't
  useEffect(() => {
    if (value && !selected && accessToken) {
      (async () => {
        try {
          const data = await searchStaff(accessToken, "");
          const found = (data?.items || []).find((s) => s.user_id === value);
          if (found) setSelected(found);
        } catch (_) {}
      })();
    }
    if (!value) setSelected(null);
  }, [value, accessToken, selected]);

  // Debounced search
  useEffect(() => {
    if (!open || !accessToken) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await searchStaff(accessToken, query);
        setResults(data?.items || []);
      } catch (e) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => debounceRef.current && clearTimeout(debounceRef.current);
  }, [query, open, accessToken]);

  // Close on outside click
  useEffect(() => {
    function onClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function pick(staff) {
    setSelected(staff);
    setOpen(false);
    setQuery("");
    onChange(staff.user_id, {
      name: staff.full_name || staff.name,
      email: staff.email,
      position: staff.position_code || staff.position_name,
    });
  }

  function clearSelection() {
    setSelected(null);
    onChange(null, null);
  }

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {selected ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "var(--fabric-space-2) var(--fabric-space-3)",
            background: "var(--fabric-green-50)",
            border: "1px solid var(--fabric-green-300)",
            borderRadius: "var(--fabric-radius)",
          }}
        >
          <div>
            <div style={{ fontWeight: 600 }}>
              {selected.full_name || selected.name}
            </div>
            <div style={{ fontSize: "0.8em", color: "var(--fabric-gray-600)" }}>
              {selected.email}
              {selected.position_code && <> · {selected.position_code}</>}
            </div>
          </div>
          <button
            type="button"
            onClick={clearSelection}
            style={{
              background: "none",
              border: "none",
              color: "var(--fabric-red-600)",
              cursor: "pointer",
              fontSize: "1.2em",
            }}
          >
            ×
          </button>
        </div>
      ) : (
        <>
          <input
            className="fabric-input"
            type="text"
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setOpen(true)}
          />
          {open && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                zIndex: 50,
                background: "white",
                border: "1px solid var(--fabric-gray-200)",
                borderRadius: "var(--fabric-radius)",
                marginTop: 4,
                maxHeight: 280,
                overflowY: "auto",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              }}
            >
              {loading && (
                <div style={{ padding: 12, color: "var(--fabric-gray-500)" }}>
                  Searching…
                </div>
              )}
              {!loading && results.length === 0 && (
                <div style={{ padding: 12, color: "var(--fabric-gray-500)" }}>
                  No staff matched.
                </div>
              )}
              {results.map((s) => (
                <button
                  key={s.user_id}
                  type="button"
                  onClick={() => pick(s)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 12px",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid var(--fabric-gray-100)",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background =
                      "var(--fabric-green-50)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  <div style={{ fontWeight: 600 }}>{s.full_name || s.name}</div>
                  <div
                    style={{
                      fontSize: "0.8em",
                      color: "var(--fabric-gray-600)",
                    }}
                  >
                    {s.email}
                    {s.position_code && <> · {s.position_code}</>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
