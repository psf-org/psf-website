"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  getCluster,
  updateCluster,
  uploadClusterCover,
  addLeader,
  updateLeader,
  deleteLeader,
  createAssociation,
  updateAssociation,
  deleteAssociation,
} from "@/lib/admin/clusters/api";
import StaffPicker from "@/components/forms/StaffPicker";

const TABS = [
  { key: "info", label: "Info" },
  { key: "leaders", label: "Leaders Timeline" },
  { key: "associations", label: "Associations" },
  { key: "visibility", label: "Visibility" },
];

const CLUSTER_ICONS = {
  AGRI: "🌾",
  INDUSTRY: "🏭",
  SERVICE: "💼",
  TRADE: "🛒",
  SPECIALIZED: "✨",
};

export default function ClusterDetailPage() {
  const { cluster_id } = useParams();
  const { accessToken } = useAuth();

  const [tab, setTab] = useState("info");
  const [cluster, setCluster] = useState(null);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setCluster(await getCluster(accessToken, cluster_id));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken, cluster_id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!cluster)
    return (
      <div className="psf-page">
        <p>Loading…</p>
      </div>
    );

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">
          {CLUSTER_ICONS[cluster.cluster_code] || "📊"} {cluster.name_en}
        </h1>
        <p className="psf-page__lead">
          <span className="psf-staff__mono">{cluster.cluster_code}</span>
          {" · /"}
          <span className="psf-staff__mono">{cluster.slug}</span>
          {" · "}status <strong>{cluster.status}</strong>
          {" · "}
          {cluster.leaders.length} leader entries
          {" · "}
          {cluster.associations.length} associations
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

      {/* Tabs */}
      <div
        style={{
          borderBottom: "2px solid var(--fabric-gray-200)",
          marginBottom: "var(--fabric-space-4)",
        }}
      >
        <div style={{ display: "flex", gap: 0 }}>
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              style={{
                padding: "12px 24px",
                background: tab === t.key ? "white" : "transparent",
                border: "none",
                borderBottom:
                  tab === t.key
                    ? "3px solid var(--fabric-green-600)"
                    : "3px solid transparent",
                color:
                  tab === t.key
                    ? "var(--fabric-green-700)"
                    : "var(--fabric-gray-600)",
                fontWeight: tab === t.key ? 700 : 500,
                cursor: "pointer",
                marginBottom: -2,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "info" && (
        <InfoTab
          cluster={cluster}
          accessToken={accessToken}
          onSaved={() => {
            setSavedAt(new Date());
            load();
          }}
          onError={setError}
        />
      )}
      {tab === "leaders" && (
        <LeadersTab
          cluster={cluster}
          accessToken={accessToken}
          onChanged={() => {
            setSavedAt(new Date());
            load();
          }}
          onError={setError}
        />
      )}
      {tab === "associations" && (
        <AssociationsTab
          cluster={cluster}
          accessToken={accessToken}
          onChanged={() => {
            setSavedAt(new Date());
            load();
          }}
          onError={setError}
        />
      )}
      {tab === "visibility" && (
        <VisibilityTab
          cluster={cluster}
          accessToken={accessToken}
          onSaved={() => {
            setSavedAt(new Date());
            load();
          }}
          onError={setError}
        />
      )}

      <div className="psf-profile__actions">
        <Link
          href="/dashboard/content/clusters"
          className="fabric-button fabric-button--ghost"
        >
          ← Back to clusters
        </Link>
      </div>
    </div>
  );
}

// ====================================================================
// Tab: Info — edit multilang + cover image
// ====================================================================

function InfoTab({ cluster, accessToken, onSaved, onError }) {
  const [form, setForm] = useState({
    name_en: cluster.name_en,
    name_rw: cluster.name_rw || "",
    name_fr: cluster.name_fr || "",
    tagline_en: cluster.tagline_en || "",
    tagline_rw: cluster.tagline_rw || "",
    tagline_fr: cluster.tagline_fr || "",
    description_en: cluster.description_en || "",
    description_rw: cluster.description_rw || "",
    description_fr: cluster.description_fr || "",
    content_en: cluster.content_en || "",
    content_rw: cluster.content_rw || "",
    content_fr: cluster.content_fr || "",
    status: cluster.status,
    display_order: cluster.display_order,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const coverRef = useRef(null);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      await updateCluster(accessToken, cluster.cluster_id, payload);
      onSaved();
    } catch (e) {
      onError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    onError(null);
    try {
      await uploadClusterCover(accessToken, cluster.cluster_id, file);
      onSaved();
    } catch (e) {
      onError(e.body?.detail || e.message);
    } finally {
      setUploading(false);
      if (coverRef.current) coverRef.current.value = "";
    }
  }

  return (
    <form onSubmit={handleSave}>
      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Cover image</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "300px 1fr",
            gap: "var(--fabric-space-4)",
            alignItems: "start",
          }}
        >
          {cluster.cover_image_path ? (
            <img
              src={cluster.cover_image_path}
              alt=""
              style={{
                width: 300,
                height: 113,
                objectFit: "cover",
                borderRadius: "var(--fabric-radius)",
              }}
            />
          ) : (
            <div
              style={{
                width: 300,
                height: 113,
                background: "var(--fabric-gray-100)",
                borderRadius: "var(--fabric-radius)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--fabric-gray-500)",
              }}
            >
              No cover image
            </div>
          )}
          <div>
            <input
              ref={coverRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleCoverPick}
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              disabled={uploading}
              onClick={() => coverRef.current?.click()}
            >
              {uploading
                ? "Uploading…"
                : cluster.cover_image_path
                  ? "Replace cover"
                  : "Upload cover"}
            </button>
            <p className="psf-page__note">
              Resized to 1920×720 max, WebP output. Used in the public cluster
              page hero section.
            </p>
          </div>
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Names (multilang)</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label">Name (EN) *</label>
            <input
              className="fabric-input"
              value={form.name_en}
              onChange={(e) => set("name_en", e.target.value)}
              required
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Name (RW)</label>
            <input
              className="fabric-input"
              value={form.name_rw}
              onChange={(e) => set("name_rw", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Name (FR)</label>
            <input
              className="fabric-input"
              value={form.name_fr}
              onChange={(e) => set("name_fr", e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Tagline (multilang)</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label">Tagline (EN)</label>
            <input
              className="fabric-input"
              value={form.tagline_en}
              onChange={(e) => set("tagline_en", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Tagline (RW)</label>
            <input
              className="fabric-input"
              value={form.tagline_rw}
              onChange={(e) => set("tagline_rw", e.target.value)}
            />
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Tagline (FR)</label>
            <input
              className="fabric-input"
              value={form.tagline_fr}
              onChange={(e) => set("tagline_fr", e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">
          Description — short blurb (multilang)
        </h2>
        <div className="psf-profile__field">
          <label className="fabric-label">Description (EN)</label>
          <textarea
            className="fabric-input"
            rows={3}
            value={form.description_en}
            onChange={(e) => set("description_en", e.target.value)}
          />
        </div>
        <div className="psf-profile__field">
          <label className="fabric-label">Description (RW)</label>
          <textarea
            className="fabric-input"
            rows={3}
            value={form.description_rw}
            onChange={(e) => set("description_rw", e.target.value)}
          />
        </div>
        <div className="psf-profile__field">
          <label className="fabric-label">Description (FR)</label>
          <textarea
            className="fabric-input"
            rows={3}
            value={form.description_fr}
            onChange={(e) => set("description_fr", e.target.value)}
          />
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">
          Long-form content — strategic plan, full page body (multilang)
        </h2>
        <div className="psf-profile__field">
          <label className="fabric-label">Content (EN)</label>
          <textarea
            className="fabric-input"
            rows={10}
            value={form.content_en}
            onChange={(e) => set("content_en", e.target.value)}
          />
        </div>
        <div className="psf-profile__field">
          <label className="fabric-label">Content (RW)</label>
          <textarea
            className="fabric-input"
            rows={10}
            value={form.content_rw}
            onChange={(e) => set("content_rw", e.target.value)}
          />
        </div>
        <div className="psf-profile__field">
          <label className="fabric-label">Content (FR)</label>
          <textarea
            className="fabric-input"
            rows={10}
            value={form.content_fr}
            onChange={(e) => set("content_fr", e.target.value)}
          />
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Status & order</h2>
        <div className="psf-profile__grid">
          <div className="psf-profile__field">
            <label className="fabric-label">Status</label>
            <select
              className="fabric-input"
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
            >
              <option value="active">active</option>
              <option value="inactive">inactive</option>
              <option value="archived">archived</option>
            </select>
          </div>
          <div className="psf-profile__field">
            <label className="fabric-label">Display order</label>
            <input
              type="number"
              className="fabric-input"
              value={form.display_order}
              onChange={(e) =>
                set("display_order", parseInt(e.target.value) || 0)
              }
            />
          </div>
        </div>
      </section>

      <button
        type="submit"
        className="psf-auth__submit"
        disabled={saving}
        style={{ maxWidth: "200px" }}
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

// ====================================================================
// Tab: Leaders Timeline
// ====================================================================

function LeadersTab({ cluster, accessToken, onChanged, onError }) {
  const [adding, setAdding] = useState(false);
  const [newLeader, setNewLeader] = useState({
    staff_user_id: null,
    title: "",
    term_start: new Date().toISOString().slice(0, 10),
    bio_en: "",
    achievements_en: "",
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    if (!newLeader.staff_user_id) {
      onError("Pick a PSF staff member first");
      return;
    }
    if (!newLeader.title) {
      onError("Title is required");
      return;
    }
    setSubmitting(true);
    onError(null);
    try {
      const payload = {
        ...newLeader,
        bio_en: newLeader.bio_en || null,
        achievements_en: newLeader.achievements_en || null,
      };
      await addLeader(accessToken, cluster.cluster_id, payload);
      setAdding(false);
      setNewLeader({
        staff_user_id: null,
        title: "",
        term_start: new Date().toISOString().slice(0, 10),
        bio_en: "",
        achievements_en: "",
      });
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function closeTerm(leader) {
    const endDate = prompt(
      "Set term end date (YYYY-MM-DD):",
      new Date().toISOString().slice(0, 10),
    );
    if (!endDate) return;
    try {
      await updateLeader(accessToken, cluster.cluster_id, leader.leader_id, {
        term_end: endDate,
      });
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    }
  }

  async function handleDelete(leader) {
    if (
      !confirm(
        `Delete this leader entry (${leader.staff_name_cached})? This cannot be undone.`,
      )
    )
      return;
    try {
      await deleteLeader(accessToken, cluster.cluster_id, leader.leader_id);
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    }
  }

  return (
    <>
      <section className="psf-profile__section">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "var(--fabric-space-3)",
          }}
        >
          <h2 className="psf-profile__section-title" style={{ margin: 0 }}>
            Leadership timeline
          </h2>
          {!adding && (
            <button
              type="button"
              className="psf-auth__submit"
              style={{ maxWidth: "200px" }}
              onClick={() => setAdding(true)}
            >
              + Add new leader
            </button>
          )}
        </div>

        {adding && (
          <form
            onSubmit={handleAdd}
            style={{
              background: "var(--fabric-green-50)",
              padding: "var(--fabric-space-4)",
              borderRadius: "var(--fabric-radius-lg)",
              marginBottom: "var(--fabric-space-4)",
            }}
          >
            <h3 style={{ marginTop: 0, color: "var(--fabric-green-700)" }}>
              New cluster leader
            </h3>
            <p
              className="psf-page__note"
              style={{ marginBottom: "var(--fabric-space-3)" }}
            >
              Adding a new leader auto-closes the previous current leader's term
              to the day before this new term_start.
            </p>

            <div className="psf-profile__field">
              <label className="fabric-label">PSF Staff *</label>
              <StaffPicker
                value={newLeader.staff_user_id}
                onChange={(uid) =>
                  setNewLeader((f) => ({ ...f, staff_user_id: uid }))
                }
              />
              <div className="psf-page__note">
                Only PSF staff accounts can lead a cluster.
              </div>
            </div>

            <div
              className="psf-profile__grid"
              style={{ marginTop: "var(--fabric-space-3)" }}
            >
              <div className="psf-profile__field">
                <label className="fabric-label">Title *</label>
                <input
                  className="fabric-input"
                  value={newLeader.title}
                  onChange={(e) =>
                    setNewLeader((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="e.g. Head of Agriculture and Livestock Cluster"
                  required
                />
              </div>
              <div className="psf-profile__field">
                <label className="fabric-label">Term start *</label>
                <input
                  type="date"
                  className="fabric-input"
                  value={newLeader.term_start}
                  onChange={(e) =>
                    setNewLeader((f) => ({ ...f, term_start: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Bio (EN)</label>
              <textarea
                className="fabric-input"
                rows={3}
                value={newLeader.bio_en}
                onChange={(e) =>
                  setNewLeader((f) => ({ ...f, bio_en: e.target.value }))
                }
                placeholder="Optional bio shown on public site."
              />
            </div>

            <div className="psf-profile__field">
              <label className="fabric-label">Initial achievements (EN)</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={newLeader.achievements_en}
                onChange={(e) =>
                  setNewLeader((f) => ({
                    ...f,
                    achievements_en: e.target.value,
                  }))
                }
              />
            </div>

            <div
              style={{
                display: "flex",
                gap: "var(--fabric-space-3)",
                marginTop: "var(--fabric-space-3)",
              }}
            >
              <button
                type="button"
                className="fabric-button fabric-button--ghost"
                onClick={() => setAdding(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="psf-auth__submit"
                disabled={submitting}
                style={{ maxWidth: "200px" }}
              >
                {submitting ? "Saving…" : "Add leader"}
              </button>
            </div>
          </form>
        )}

        {cluster.leaders.length === 0 && (
          <p
            className="psf-page__note"
            style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
          >
            No leadership history yet. Click "+ Add new leader" to start the
            timeline.
          </p>
        )}

        {/* Vertical timeline visualization */}
        <div style={{ position: "relative", paddingLeft: 40 }}>
          {cluster.leaders.length > 0 && (
            <div
              style={{
                position: "absolute",
                left: 19,
                top: 0,
                bottom: 0,
                width: 2,
                background: "var(--fabric-green-200)",
              }}
            />
          )}
          {cluster.leaders.map((l) => (
            <div
              key={l.leader_id}
              style={{
                position: "relative",
                marginBottom: "var(--fabric-space-4)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: -32,
                  top: 8,
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: l.is_current
                    ? "var(--fabric-green-600)"
                    : "var(--fabric-gray-300)",
                  border: "3px solid white",
                  boxShadow: "0 0 0 2px var(--fabric-green-200)",
                }}
              />
              <div
                style={{
                  background: "white",
                  border: l.is_current
                    ? "2px solid var(--fabric-green-500)"
                    : "1px solid var(--fabric-gray-200)",
                  borderRadius: "var(--fabric-radius-lg)",
                  padding: "var(--fabric-space-4)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: 0, color: "var(--fabric-green-700)" }}>
                      {l.staff_name_cached}
                    </h3>
                    <div
                      style={{
                        color: "var(--fabric-gray-700)",
                        fontWeight: 500,
                        marginTop: 4,
                      }}
                    >
                      {l.title}
                    </div>
                    <div
                      className="psf-page__note"
                      style={{ fontSize: "0.85em", marginTop: 4 }}
                    >
                      {l.staff_position_cached} · {l.staff_email_cached}
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        fontSize: "0.85em",
                        color: "var(--fabric-gray-600)",
                      }}
                    >
                      <strong>{l.term_start}</strong> →{" "}
                      <strong>{l.term_end || "present"}</strong>
                      {l.is_current && (
                        <span
                          style={{
                            marginLeft: 12,
                            background: "var(--fabric-green-100)",
                            color: "var(--fabric-green-800)",
                            padding: "2px 10px",
                            borderRadius: 999,
                            fontSize: "0.85em",
                            fontWeight: 600,
                          }}
                        >
                          CURRENT
                        </span>
                      )}
                    </div>
                    {l.bio_en && (
                      <p
                        style={{
                          marginTop: 8,
                          fontSize: "0.9em",
                          color: "var(--fabric-gray-700)",
                        }}
                      >
                        {l.bio_en}
                      </p>
                    )}
                  </div>
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    {l.is_current && (
                      <button
                        type="button"
                        className="fabric-button fabric-button--ghost"
                        style={{ fontSize: "0.85em", padding: "4px 12px" }}
                        onClick={() => closeTerm(l)}
                      >
                        Close term
                      </button>
                    )}
                    {!l.is_current && (
                      <button
                        type="button"
                        className="fabric-button fabric-button--danger"
                        style={{ fontSize: "0.85em", padding: "4px 12px" }}
                        onClick={() => handleDelete(l)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

// ====================================================================
// Tab: Associations
// ====================================================================

const EMPTY_ASSOC = {
  association_name: "",
  association_code: "",
  description: "",
  leader_name: "",
  leader_position: "Chairperson",
  leader_bio: "",
  company_name: "",
  tin_number: "",
  email: "",
  telephone: "",
  address: "",
  website_url: "",
  managed_by_user_id: null,
  is_publicly_visible: false,
  is_featured: false,
  display_order: 0,
};

function AssociationsTab({ cluster, accessToken, onChanged, onError }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_ASSOC);
  const [submitting, setSubmitting] = useState(false);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.association_name || !form.leader_name) {
      onError("Association name and leader name are required");
      return;
    }
    setSubmitting(true);
    onError(null);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      if (editingId) {
        await updateAssociation(
          accessToken,
          cluster.cluster_id,
          editingId,
          payload,
        );
      } else {
        await createAssociation(accessToken, cluster.cluster_id, payload);
      }
      setAdding(false);
      setEditingId(null);
      setForm(EMPTY_ASSOC);
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(a) {
    setEditingId(a.association_id);
    setAdding(true);
    setForm({
      association_name: a.association_name,
      association_code: a.association_code || "",
      description: a.description || "",
      leader_name: a.leader_name,
      leader_position: a.leader_position,
      leader_bio: a.leader_bio || "",
      company_name: a.company_name || "",
      tin_number: a.tin_number || "",
      email: a.email || "",
      telephone: a.telephone || "",
      address: a.address || "",
      website_url: a.website_url || "",
      managed_by_user_id: a.managed_by_user_id,
      is_publicly_visible: a.is_publicly_visible,
      is_featured: a.is_featured,
      display_order: a.display_order,
    });
  }

  async function handleDelete(a) {
    if (!confirm(`Delete ${a.association_name}? This cannot be undone.`))
      return;
    try {
      await deleteAssociation(
        accessToken,
        cluster.cluster_id,
        a.association_id,
      );
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    }
  }

  async function toggleVisibility(a) {
    try {
      await updateAssociation(
        accessToken,
        cluster.cluster_id,
        a.association_id,
        {
          is_publicly_visible: !a.is_publicly_visible,
        },
      );
      onChanged();
    } catch (e) {
      onError(e.body?.detail || e.message);
    }
  }

  return (
    <section className="psf-profile__section">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--fabric-space-3)",
        }}
      >
        <h2 className="psf-profile__section-title" style={{ margin: 0 }}>
          Associations ({cluster.associations.length})
        </h2>
        {!adding && (
          <button
            type="button"
            className="psf-auth__submit"
            style={{ maxWidth: "200px" }}
            onClick={() => {
              setAdding(true);
              setForm(EMPTY_ASSOC);
              setEditingId(null);
            }}
          >
            + Add association
          </button>
        )}
      </div>

      {!cluster.associations_publicly_visible && (
        <div
          className="psf-auth__alert psf-auth__alert--info"
          style={{ marginBottom: "var(--fabric-space-3)" }}
        >
          ℹ️ This cluster's associations are{" "}
          <strong>hidden from the public site</strong>. Even if individual
          associations are marked publicly visible, none will render until you
          enable the cluster-level toggle on the Visibility tab.
        </div>
      )}

      {adding && (
        <form
          onSubmit={handleSubmit}
          style={{
            background: "var(--fabric-green-50)",
            padding: "var(--fabric-space-4)",
            borderRadius: "var(--fabric-radius-lg)",
            marginBottom: "var(--fabric-space-4)",
          }}
        >
          <h3 style={{ marginTop: 0, color: "var(--fabric-green-700)" }}>
            {editingId ? "Edit association" : "New association"}
          </h3>

          <div className="psf-profile__grid">
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Association name *</label>
              <input
                className="fabric-input"
                value={form.association_name}
                onChange={(e) => set("association_name", e.target.value)}
                placeholder="e.g. Rwanda Coffee Cooperatives Federation"
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Short code (e.g. acronym)</label>
              <input
                className="fabric-input"
                value={form.association_code}
                onChange={(e) => set("association_code", e.target.value)}
                placeholder="e.g. RCCF"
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
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
          </div>

          <h4 style={{ marginTop: 24, color: "var(--fabric-gray-800)" }}>
            Leader (external person, e.g. Chairperson)
          </h4>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Leader name *</label>
              <input
                className="fabric-input"
                value={form.leader_name}
                onChange={(e) => set("leader_name", e.target.value)}
                required
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Leader position</label>
              <select
                className="fabric-input"
                value={form.leader_position}
                onChange={(e) => set("leader_position", e.target.value)}
              >
                <option value="Chairperson">Chairperson</option>
                <option value="Chairman">Chairman</option>
                <option value="Vice Chairperson">Vice Chairperson</option>
                <option value="Vice Chairman">Vice Chairman</option>
                <option value="Secretary General">Secretary General</option>
                <option value="President">President</option>
                <option value="Coordinator">Coordinator</option>
              </select>
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Leader bio</label>
              <textarea
                className="fabric-input"
                rows={2}
                value={form.leader_bio}
                onChange={(e) => set("leader_bio", e.target.value)}
              />
            </div>
          </div>

          <h4 style={{ marginTop: 24, color: "var(--fabric-gray-800)" }}>
            Business / contact details
          </h4>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label className="fabric-label">Company name</label>
              <input
                className="fabric-input"
                value={form.company_name}
                onChange={(e) => set("company_name", e.target.value)}
                placeholder="Optional — leader's company"
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">TIN number</label>
              <input
                className="fabric-input"
                value={form.tin_number}
                onChange={(e) => set("tin_number", e.target.value)}
                placeholder="Rwandan TIN"
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Email</label>
              <input
                type="email"
                className="fabric-input"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Telephone</label>
              <input
                className="fabric-input"
                value={form.telephone}
                onChange={(e) => set("telephone", e.target.value)}
                placeholder="0788XXXXXX"
              />
            </div>
            <div
              className="psf-profile__field"
              style={{ gridColumn: "1 / -1" }}
            >
              <label className="fabric-label">Address</label>
              <input
                className="fabric-input"
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
              />
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Website URL</label>
              <input
                type="url"
                className="fabric-input"
                value={form.website_url}
                onChange={(e) => set("website_url", e.target.value)}
              />
            </div>
          </div>

          <h4 style={{ marginTop: 24, color: "var(--fabric-gray-800)" }}>
            Managed by PSF staff
          </h4>
          <p
            className="psf-page__note"
            style={{ marginBottom: "var(--fabric-space-2)" }}
          >
            The PSF staff member in charge of this association. They can edit
            this association even without cluster_manage privilege.
          </p>
          <StaffPicker
            value={form.managed_by_user_id}
            onChange={(uid) => set("managed_by_user_id", uid)}
          />

          <h4 style={{ marginTop: 24, color: "var(--fabric-gray-800)" }}>
            Display options
          </h4>
          <div className="psf-profile__grid">
            <div className="psf-profile__field">
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--fabric-space-2)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.is_publicly_visible}
                  onChange={(e) => set("is_publicly_visible", e.target.checked)}
                />
                Show on public site
              </label>
              <div className="psf-page__note">
                Requires the cluster-level toggle (Visibility tab) to also be
                enabled.
              </div>
            </div>
            <div className="psf-profile__field">
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--fabric-space-2)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => set("is_featured", e.target.checked)}
                />
                Featured (shown first)
              </label>
            </div>
            <div className="psf-profile__field">
              <label className="fabric-label">Display order</label>
              <input
                type="number"
                className="fabric-input"
                value={form.display_order}
                onChange={(e) =>
                  set("display_order", parseInt(e.target.value) || 0)
                }
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: "var(--fabric-space-3)",
              marginTop: "var(--fabric-space-4)",
            }}
          >
            <button
              type="button"
              className="fabric-button fabric-button--ghost"
              onClick={() => {
                setAdding(false);
                setEditingId(null);
                setForm(EMPTY_ASSOC);
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="psf-auth__submit"
              disabled={submitting}
              style={{ maxWidth: "200px" }}
            >
              {submitting ? "Saving…" : editingId ? "Update" : "Create"}
            </button>
          </div>
        </form>
      )}

      {cluster.associations.length === 0 && !adding && (
        <p
          className="psf-page__note"
          style={{ textAlign: "center", padding: "var(--fabric-space-6)" }}
        >
          No associations yet. Click "+ Add association" to add one.
        </p>
      )}

      <div className="psf-staff__table-wrap">
        <table className="psf-staff__table">
          <thead>
            <tr>
              <th>Association</th>
              <th>Leader / Company</th>
              <th>Contact</th>
              <th>Managed by</th>
              <th>Public</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cluster.associations.map((a) => (
              <tr key={a.association_id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{a.association_name}</div>
                  {a.association_code && (
                    <div
                      className="psf-staff__mono"
                      style={{
                        fontSize: "0.75em",
                        color: "var(--fabric-gray-500)",
                      }}
                    >
                      {a.association_code}
                    </div>
                  )}
                </td>
                <td style={{ fontSize: "0.9em" }}>
                  <div>{a.leader_name}</div>
                  <div
                    style={{
                      color: "var(--fabric-gray-600)",
                      fontSize: "0.85em",
                    }}
                  >
                    {a.leader_position}
                    {a.company_name && <> · {a.company_name}</>}
                  </div>
                </td>
                <td
                  style={{
                    fontSize: "0.85em",
                    color: "var(--fabric-gray-600)",
                  }}
                >
                  {a.email && <div>{a.email}</div>}
                  {a.telephone && (
                    <div className="psf-staff__mono">{a.telephone}</div>
                  )}
                </td>
                <td style={{ fontSize: "0.85em" }}>
                  {a.managed_by_name_cached || (
                    <em style={{ color: "var(--fabric-gray-400)" }}>
                      Unassigned
                    </em>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => toggleVisibility(a)}
                    style={{
                      background: a.is_publicly_visible
                        ? "var(--fabric-green-100)"
                        : "var(--fabric-gray-100)",
                      color: a.is_publicly_visible
                        ? "var(--fabric-green-800)"
                        : "var(--fabric-gray-600)",
                      border: "none",
                      padding: "4px 12px",
                      borderRadius: 999,
                      fontSize: "0.8em",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {a.is_publicly_visible ? "✓ Public" : "Hidden"}
                  </button>
                  {a.is_featured && (
                    <span
                      style={{
                        marginLeft: 4,
                        color: "var(--fabric-orange-600)",
                        fontSize: "0.85em",
                      }}
                    >
                      ★
                    </span>
                  )}
                </td>
                <td>
                  <span
                    className={`psf-staff__status psf-staff__status--${a.status === "active" ? "active" : "inactive"}`}
                  >
                    {a.status}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="psf-staff__row-action"
                    onClick={() => startEdit(a)}
                  >
                    Edit
                  </button>
                  {" · "}
                  <button
                    type="button"
                    className="psf-staff__row-action"
                    style={{ color: "var(--fabric-red-600)" }}
                    onClick={() => handleDelete(a)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ====================================================================
// Tab: Visibility
// ====================================================================

function VisibilityTab({ cluster, accessToken, onSaved, onError }) {
  const [saving, setSaving] = useState(false);
  const visible = cluster.associations_publicly_visible;
  const associationPublicCount = cluster.associations.filter(
    (a) => a.is_publicly_visible,
  ).length;

  async function toggleVisibility() {
    setSaving(true);
    onError(null);
    try {
      await updateCluster(accessToken, cluster.cluster_id, {
        associations_publicly_visible: !visible,
      });
      onSaved();
    } catch (e) {
      onError(e.body?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="psf-profile__section">
      <h2 className="psf-profile__section-title">
        Public visibility of associations
      </h2>
      <p
        className="psf-page__note"
        style={{ marginBottom: "var(--fabric-space-3)" }}
      >
        Per Cluster-Assoc design: associations are{" "}
        <strong>not shown to the public</strong> by default. The cluster leader
        (or anyone with <code>cluster_manage</code> privilege) controls whether
        the public site renders the association list on this cluster's page.
      </p>

      <div
        style={{
          background: visible
            ? "var(--fabric-green-50)"
            : "var(--fabric-gray-50)",
          border: `2px solid ${visible ? "var(--fabric-green-300)" : "var(--fabric-gray-200)"}`,
          borderRadius: "var(--fabric-radius-lg)",
          padding: "var(--fabric-space-4)",
          marginBottom: "var(--fabric-space-3)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            <div
              style={{
                fontWeight: 700,
                fontSize: "1.1em",
                color: visible
                  ? "var(--fabric-green-700)"
                  : "var(--fabric-gray-700)",
              }}
            >
              {visible
                ? "✓ Associations are visible to the public"
                : "🔒 Associations are hidden from the public"}
            </div>
            <div className="psf-page__note" style={{ marginTop: 4 }}>
              {visible ? (
                <>
                  The public cluster page at{" "}
                  <code>/clusters/{cluster.slug}</code> will render{" "}
                  <strong>{associationPublicCount}</strong> association
                  {associationPublicCount === 1 ? "" : "s"} (those marked
                  publicly visible AND in active status).
                </>
              ) : (
                <>
                  No associations appear on the public cluster page, regardless
                  of each association's individual{" "}
                  <code>is_publicly_visible</code> flag. Toggle this ON to
                  enable public listing.
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={toggleVisibility}
            style={{
              background: visible
                ? "var(--fabric-red-500)"
                : "var(--fabric-green-600)",
              color: "white",
              border: "none",
              padding: "10px 24px",
              borderRadius: "var(--fabric-radius)",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {saving
              ? "Saving…"
              : visible
                ? "Hide from public"
                : "Show to public"}
          </button>
        </div>
      </div>

      <div style={{ marginTop: "var(--fabric-space-4)" }}>
        <h3 style={{ color: "var(--fabric-gray-800)" }}>
          Two-level visibility rule
        </h3>
        <p className="psf-page__note">
          An association renders publicly only when BOTH flags are true:
        </p>
        <ul style={{ color: "var(--fabric-gray-700)", marginTop: 8 }}>
          <li>
            <code>clusters.associations_publicly_visible = TRUE</code> (this
            toggle above)
          </li>
          <li>
            <code>associations.is_publicly_visible = TRUE</code> (per-row toggle
            in Associations tab)
          </li>
          <li>
            <code>associations.status = 'active'</code>
          </li>
        </ul>
        <p className="psf-page__note" style={{ marginTop: 12 }}>
          Currently{" "}
          <strong>
            {associationPublicCount} of {cluster.associations.length}
          </strong>{" "}
          associations have their individual visibility flag enabled.
        </p>
      </div>
    </section>
  );
}
