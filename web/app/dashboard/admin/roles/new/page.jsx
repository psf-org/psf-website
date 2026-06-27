"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { listAllPrivileges, createRole } from "@/lib/admin/roles/api";

export default function NewRolePage() {
  const router = useRouter();
  const { accessToken } = useAuth();

  const [privileges, setPrivileges] = useState([]);
  const [form, setForm] = useState({
    role_code: "",
    name: "",
    description: "",
  });
  const [selected, setSelected] = useState(new Set());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setPrivileges(await listAllPrivileges(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  function toggle(code) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const created = await createRole(accessToken, {
        role_code: form.role_code.toUpperCase(),
        name: form.name,
        description: form.description || null,
        privilege_codes: Array.from(selected),
      });
      router.push(`/dashboard/admin/roles/${created.role_code}`);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setCreating(false);
    }
  }

  // Group privileges by category
  const grouped = new Map();
  for (const p of privileges) {
    const cat = p.category || "general";
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(p);
  }

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">New role</h1>
        <p className="psf-page__lead">
          Define a role and pick which privileges its members get.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Identity</h2>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Role code *</label>
              <input
                className="fabric-input"
                value={form.role_code}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    role_code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. R10"
                required
              />
              <div className="psf-page__note">
                R followed by 1-4 digits (e.g. R10, R20)
              </div>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Role name *</label>
              <input
                className="fabric-input"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. Content Reviewer"
                required
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Description</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>
          </div>
        </section>

        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Initial privileges</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            {selected.size} of {privileges.length} selected. You can adjust
            these later on the edit page.
          </p>
          {Array.from(grouped.entries()).map(([category, privs]) => (
            <div
              key={category}
              style={{ marginBottom: "var(--fabric-space-4)" }}
            >
              <h3
                style={{
                  color: "var(--fabric-orange-600)",
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  marginBottom: "var(--fabric-space-2)",
                }}
              >
                {category.replace(/_/g, " ")}
              </h3>
              <div className="psf-priv-grid">
                {privs.map((p) => (
                  <label
                    key={p.privilege_code}
                    className={`psf-priv-row ${selected.has(p.privilege_code) ? "psf-priv-row--checked" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(p.privilege_code)}
                      onChange={() => toggle(p.privilege_code)}
                    />
                    <div>
                      <div className="psf-priv-row__name">
                        {p.name}{" "}
                        <span
                          className="psf-staff__mono"
                          style={{
                            color: "var(--fabric-gray-500)",
                            fontSize: "0.75em",
                          }}
                        >
                          {p.privilege_code}
                        </span>
                      </div>
                      <div className="psf-priv-row__desc">{p.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="psf-profile__actions">
          <Link
            href="/dashboard/admin/roles"
            className="fabric-button fabric-button--ghost"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="psf-auth__submit"
            disabled={creating}
            style={{ maxWidth: "200px" }}
          >
            {creating ? "Creating…" : "Create role"}
          </button>
        </div>
      </form>
    </div>
  );
}
