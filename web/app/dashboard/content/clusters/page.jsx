"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listClusters } from "@/lib/admin/clusters/api";

const CLUSTER_ICONS = {
  AGRI: "🌾",
  INDUSTRY: "🏭",
  SERVICE: "💼",
  TRADE: "🛒",
  SPECIALIZED: "✨",
};

export default function ClustersListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(await listClusters(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="psf-page">
      <div className="psf-page__header">
        <h1 className="psf-page__title">PSF Clusters</h1>
        <p className="psf-page__lead">
          Five fixed clusters represent the PSF private-sector organization.
          Each cluster has a leadership timeline (PSF staff who lead the cluster
          over time) and member associations.
        </p>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      {data && (
        <section className="psf-profile__section">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "var(--fabric-space-3)",
            }}
          >
            {data.items.map((c) => (
              <Link
                key={c.cluster_id}
                href={`/dashboard/content/clusters/${c.cluster_id}`}
                style={{
                  display: "block",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                <div
                  style={{
                    background: "white",
                    border: "1px solid var(--fabric-gray-200)",
                    borderLeft: "4px solid var(--fabric-green-500)",
                    borderRadius: "var(--fabric-radius-lg)",
                    padding: "var(--fabric-space-4)",
                    transition:
                      "border-color 0.15s, transform 0.15s, box-shadow 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor =
                      "var(--fabric-green-500)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(0,0,0,0.08)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor =
                      "var(--fabric-gray-200)";
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ fontSize: "2em" }}>
                      {CLUSTER_ICONS[c.cluster_code] || "📊"}
                    </div>
                    <span
                      className={`psf-staff__status psf-staff__status--${c.status === "active" ? "active" : "inactive"}`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <h2
                    style={{
                      margin: "12px 0 8px 0",
                      color: "var(--fabric-green-700)",
                    }}
                  >
                    {c.name_en}
                  </h2>
                  <div
                    className="psf-staff__mono"
                    style={{
                      fontSize: "0.75em",
                      color: "var(--fabric-gray-500)",
                    }}
                  >
                    {c.cluster_code} · /{c.slug}
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.9em",
                      }}
                    >
                      <span style={{ color: "var(--fabric-gray-600)" }}>
                        Current leader
                      </span>
                      <span style={{ fontWeight: 600 }}>
                        {c.current_leader_name || (
                          <em style={{ color: "var(--fabric-gray-400)" }}>
                            None assigned
                          </em>
                        )}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.9em",
                      }}
                    >
                      <span style={{ color: "var(--fabric-gray-600)" }}>
                        Leadership timeline
                      </span>
                      <span style={{ fontWeight: 600 }}>
                        {c.leader_count} entries
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.9em",
                      }}
                    >
                      <span style={{ color: "var(--fabric-gray-600)" }}>
                        Associations
                      </span>
                      <span style={{ fontWeight: 600 }}>
                        {c.association_count}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.9em",
                        marginTop: 4,
                      }}
                    >
                      <span style={{ color: "var(--fabric-gray-600)" }}>
                        Associations public?
                      </span>
                      <span
                        style={{
                          fontWeight: 600,
                          color: c.associations_publicly_visible
                            ? "var(--fabric-green-700)"
                            : "var(--fabric-gray-500)",
                        }}
                      >
                        {c.associations_publicly_visible ? "✓ Yes" : "Hidden"}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
