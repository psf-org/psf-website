"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { matchItem, useMenu } from "@/lib/dashboard/menu";
import Icon from "@/components/ui/Icon";
import { RwToggle } from "@/components/forms/RwFields";

function useTheme() {
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("psf-theme", next);
    } catch {}
    setTheme(next);
  };
  return [theme, toggle];
}

export default function Topbar({ onMenuClick, onRailClick }) {
  const pathname = usePathname();
  const router = useRouter();
  const { flat } = useMenu();
  const [theme, toggleTheme] = useTheme();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const box = useRef(null);
  const current = matchItem(flat, pathname);
  const tail = current && pathname !== current.href ? decodeURIComponent(pathname.slice(current.href.length + 1).split("/")[0]) : null;

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return flat.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(t)).slice(0, 8);
  }, [q, flat]);

  useEffect(() => {
    setSel(0);
  }, [q]);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        box.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href) => {
    setQ("");
    box.current?.blur();
    router.push(href);
  };

  return (
    <header className="psf-topbar">
      <button type="button" className="psf-topbar__btn psf-topbar__menu" onClick={onMenuClick} aria-label="Open menu"><Icon name="menu" /></button>
      <button type="button" className="psf-topbar__btn psf-topbar__rail" onClick={onRailClick} aria-label="Collapse menu"><Icon name="rail" /></button>
      <nav className="psf-topbar__crumbs" aria-label="Breadcrumb">
        {current ? (
          <>
            <span>{current.group}</span>
            <Icon name="chevron" size={14} />
            {tail ? <Link href={current.href}>{current.label}</Link> : <b>{current.label}</b>}
            {tail && (<><Icon name="chevron" size={14} /><b>{tail === "new" ? "New" : tail}</b></>)}
          </>
        ) : (
          <b>Dashboard</b>
        )}
      </nav>
      <div className="psf-topbar__search">
        <Icon name="search" />
        <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Go to… (Ctrl K)" aria-label="Search menus"
          onBlur={() => setTimeout(() => setQ(""), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setSel((s) => Math.min(s + 1, results.length - 1));
            if (e.key === "ArrowUp") setSel((s) => Math.max(s - 1, 0));
            if (e.key === "Enter" && results[sel]) go(results[sel].href);
            if (e.key === "Escape") setQ("");
          }} />
        {results.length > 0 && (
          <div className="psf-topbar__results" role="listbox">
            {results.map((r, i) => (
              <a key={r.key} href={r.href} role="option" aria-selected={i === sel} onMouseDown={(e) => { e.preventDefault(); go(r.href); }}>
                <span>{r.label}</span><small>{r.group}</small>
              </a>
            ))}
          </div>
        )}
      </div>
      {/(\/content|\/trade-missions|\/sms|\/connect)/.test(pathname || "") && <RwToggle />}
      <button type="button" className="psf-topbar__btn" onClick={toggleTheme} aria-label="Switch theme" title="Switch theme">
        <Icon name={theme === "dark" ? "sun" : "moon"} />
      </button>
    </header>
  );
}
