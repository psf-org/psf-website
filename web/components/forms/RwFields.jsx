"use client";
// Kinyarwanda fields are hidden by default in every dashboard form; one switch shows them again.
// Works on every form without changing it: fields labelled "RW", "… (RW)" or "Kinyarwanda" and every
// element marked data-lang="rw" are hidden while the switch is off. If a hidden field already has text
// (editing older content), a notice says so, so nothing is lost or overwritten unknowingly.
import { useEffect, useState } from "react";

const KEY = "psf.showKinyarwanda";
const EVT = "psf:rw-toggle";
const RW_LABEL = /^(rw|.*\(rw\).*|.*kinyarwanda.*|🇷🇼.*)$/i;

export function readShowRw() {
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function setShowRw(on) {
  try { window.localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private window */ }
  document.documentElement.dataset.showRw = on ? "true" : "false";
  window.dispatchEvent(new CustomEvent(EVT, { detail: on }));
}

export function useShowRw() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(readShowRw());
    const f = (e) => setOn(Boolean(e.detail));
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return [on, setShowRw];
}

function markRwFields(root) {
  root.querySelectorAll("label.fabric-label, .psf-multilang__label").forEach((label) => {
    const text = (label.textContent || "").replace(/\*/g, "").trim();
    if (!RW_LABEL.test(text)) return;
    const box = label.closest(".psf-profile__field") || label.parentElement;
    if (box && box.dataset.lang !== "rw") box.dataset.lang = "rw";
  });
  let filled = 0;
  root.querySelectorAll('[data-lang="rw"]').forEach((box) => {
    const has = [...box.querySelectorAll("input:not([type=checkbox]), textarea")].some((i) => (i.value || "").trim());
    if (has) filled += 1;
  });
  return filled;
}

/** Mounted once in the dashboard layout: keeps the page marked and shows the "hidden text" notice. */
export function RwFieldsScope() {
  const [on] = useShowRw();
  const [filled, setFilled] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.showRw = readShowRw() ? "true" : "false";
    const main = document.getElementById("main") || document.body;
    let t = null;
    const run = () => { t = null; setFilled(markRwFields(main)); };
    run();
    const mo = new MutationObserver(() => { if (!t) t = setTimeout(run, 120); });
    mo.observe(main, { childList: true, subtree: true });
    main.addEventListener("input", run);
    return () => { mo.disconnect(); main.removeEventListener("input", run); if (t) clearTimeout(t); };
  }, []);
  if (on || filled === 0) return null;
  return (
    <div className="psf-rw-notice" role="status">
      This item already has Kinyarwanda text in {filled} hidden field{filled > 1 ? "s" : ""}.
      <button type="button" className="psf-rw-notice__btn" onClick={() => setShowRw(true)}>Show Kinyarwanda fields</button>
    </div>
  );
}

/** The switch, shown in the top bar. */
export function RwToggle() {
  const [on, set] = useShowRw();
  return (
    <button
      type="button"
      className={`psf-rw-toggle${on ? " is-on" : ""}`}
      aria-pressed={on}
      onClick={() => set(!on)}
      title="Show or hide the Kinyarwanda fields in forms"
    >
      <span className="psf-rw-toggle__dot" aria-hidden="true" />
      RW fields {on ? "shown" : "hidden"}
    </button>
  );
}
