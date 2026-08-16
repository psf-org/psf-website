"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getRole,
  updateRoleMetadata,
  replaceRolePrivileges,
  deleteRole,
} from "@/lib/admin/roles/api";

export default function EditRolePage() {
  const { role_code } = useParams();
  const router = useRouter();
  const { accessToken } = useAuth();

  const [role, setRole] = useState(null);
  const [metaForm, setMetaForm] = useState(null);
  const [selectedCodes, setSelectedCodes] = useState(new Set());
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingPrivs, setSavingPrivs] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getRole(accessToken, role_code);
      setRole(data);
      setMetaForm({ name: data.name, description: data.description || "" });
      setSelectedCodes(
        new Set(
          data.privileges
            .filter((p) => p.is_assigned)
            .map((p) => p.privilege_code),
        ),
      );
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, role_code]);

  useEffect(() => {
    load();
  }, [load]);

  function togglePriv(code) {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async function handleSaveMeta(e) {
    e.preventDefault();
    setError(null);
    setSavedAt(null);
    setSavingMeta(true);
    try {
      await updateRoleMetadata(accessToken, role_code, metaForm);
      setSavedAt(new Date());
      await load();
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleSavePrivs() {
    setError(null);
    setSavedAt(null);
    setSavingPrivs(true);
    try {
      const updated = await replaceRolePrivileges(
        accessToken,
        role_code,
        Array.from(selectedCodes),
      );
      setRole(updated);
      setSelectedCodes(
        new Set(
          updated.privileges
            .filter((p) => p.is_assigned)
            .map((p) => p.privilege_code),
        ),
      );
      setSavedAt(new Date());
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setSavingPrivs(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(`Permanently delete role ${role_code}? This cannot be undone.`)
    )
      return;
    setDeleting(true);
    try {
      await deleteRole(accessToken, role_code);
      router.push("/dashboard/admin/roles");
    } catch (e) {
      setError(e.body?.detail || e.message);
      setDeleting(false);
    }
  }

  if (!role || !metaForm)
    return (
      <div className="psf-page">
        <p>Loading role…</p>
      </div>
    );

  // Group privileges by category
  const grouped = new Map();
  for (const p of role.privileges) {
    const cat = p.category || "general";
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(p);
  }
  // Determine if there are unsaved privilege changes
  const currentAssigned = new Set(
    role.privileges.filter((p) => p.is_assigned).map((p) => p.privilege_code),
  );
  const hasPrivChanges =
    selectedCodes.size !== currentAssigned.size ||
    Array.from(selectedCodes).some((c) => !currentAssigned.has(c));

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          {role.name}
          {role.is_protected && (
            <span
              style={{
                marginLeft: 12,
                fontSize: "0.6em",
                color: "var(--fabric-orange-600)",
              }}
            >
              🔒 PROTECTED
            </span>
          )}
        </h1>
        <p className="psf-page__lead">
          <span className="psf-staff__mono">{role.role_code}</span>
          {" · "}
          {role.staff_count} staff member{role.staff_count === 1 ? "" : "s"}
          {" · "}
          {selectedCodes.size} of {role.privileges.length} privileges
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}
      {savedAt && (
        <div className="psf-auth__alert psf-auth__alert--info">
          Saved at {savedAt.toLocaleTimeString()}.
        </div>
      )}

      <form onSubmit={handleSaveMeta}>
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Role details</h2>
          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Role name</label>
              <input
                className="fabric-input"
                value={metaForm.name}
                onChange={(e) =>
                  setMetaForm((f) => ({ ...f, name: e.target.value }))
                }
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
                value={metaForm.description}
                onChange={(e) =>
                  setMetaForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>
          </div>
          <div style={{ marginTop: "var(--fabric-space-3)" }}>
            <button
              type="submit"
              className="fabric-button fabric-button--ghost"
              disabled={savingMeta}
            >
              {savingMeta ? "Saving…" : "Save name & description"}
            </button>
          </div>
        </section>
      </form>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Privileges</h2>
        <p
          className="psf-page__note"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          Toggle each privilege to grant or revoke. Click "Save privilege
          changes" to apply.
          {role.is_protected && (
            <>
              {" "}
              The <strong>role_manage</strong> privilege is locked on for
              protected roles.
            </>
          )}
        </p>

        {Array.from(grouped.entries()).map(([category, privs]) => (
          <div key={category} style={{ marginBottom: "var(--fabric-space-4)" }}>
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
              {privs.map((p) => {
                const isLocked =
                  role.is_protected && p.privilege_code === "role_manage";
                return (
                  <label
                    key={p.privilege_code}
                    className={`psf-priv-row ${selectedCodes.has(p.privilege_code) ? "psf-priv-row--checked" : ""} ${isLocked ? "psf-priv-row--locked" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCodes.has(p.privilege_code)}
                      onChange={() => !isLocked && togglePriv(p.privilege_code)}
                      disabled={isLocked}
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
                );
              })}
            </div>
          </div>
        ))}

        <div
          style={{
            marginTop: "var(--fabric-space-4)",
            display: "flex",
            gap: "var(--fabric-space-3)",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="psf-auth__submit"
            style={{ maxWidth: "260px" }}
            onClick={handleSavePrivs}
            disabled={savingPrivs || !hasPrivChanges}
          >
            {savingPrivs ? "Saving…" : "Save privilege changes"}
          </button>
          {hasPrivChanges && (
            <span
              style={{
                color: "var(--fabric-orange-600)",
                fontSize: "0.9em",
                fontWeight: 500,
              }}
            >
              ● Unsaved changes
            </span>
          )}
        </div>
      </section>

      {!role.is_protected && (
        <section
          className="psf-profile__section"
          style={{ borderLeft: "3px solid var(--fabric-red-500)" }}
        >
          <h2 className="psf-profile__section-title">Danger zone</h2>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-3)" }}
          >
            {role.staff_count > 0 ? (
              <>
                This role has {role.staff_count} staff member(s) assigned.
                Reassign them to a different role before deleting.
              </>
            ) : (
              <>
                Permanently removes this role from the database. Privilege
                bindings are dropped automatically.
              </>
            )}
          </p>
          <button
            type="button"
            className="fabric-button fabric-button--danger"
            disabled={deleting || role.staff_count > 0}
            onClick={handleDelete}
          >
            {deleting ? "Deleting…" : "Delete role"}
          </button>
        </section>
      )}

      <div className="psf-profile__actions">
        <Link
          href="/dashboard/admin/roles"
          className="fabric-button fabric-button--ghost"
        >
          Back to roles
        </Link>
      </div>
    </div>
  );
}
