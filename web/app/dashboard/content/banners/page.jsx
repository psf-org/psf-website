"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { listBanners, toggleBanner, reorderBanner } from "@/lib/banners/api";

export default function BannersListPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setError(null);
    try {
      setData(await listBanners(accessToken));
    } catch (e) {
      setError(e.body?.detail || e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleToggle(id) {
    setActing(true);
    setError(null);
    try {
      await toggleBanner(accessToken, id);
      await load();
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  async function handleReorder(id, direction) {
    setActing(true);
    setError(null);
    try {
      const res = await reorderBanner(accessToken, id, direction);
      setData(res);
    } catch (e) {
      setError(e.body?.detail || e.message);
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="psf-page">
      <div
        className="psf-page__header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--fabric-space-3)",
        }}
      >
        <div>
          <h1 className="psf-page__title">Banners & Carousel</h1>
          <p className="psf-page__lead">
            Homepage hero slides. Order top-to-bottom determines display
            sequence.
          </p>
        </div>
        <Link
          href="/dashboard/content/banners/new"
          className="psf-auth__submit"
          style={{ maxWidth: "200px" }}
        >
          + New banner
        </Link>
      </div>

      {error && (
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      )}

      <section className="psf-profile__section">
        {data && (
          <div className="psf-staff__table-wrap">
            <table className="psf-staff__table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Order</th>
                  <th style={{ width: 140 }}>Image</th>
                  <th>Title (EN)</th>
                  <th>Subtitle (EN)</th>
                  <th>Window</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((b, idx) => (
                  <tr key={b.banner_id}>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <button
                          type="button"
                          disabled={acting || idx === 0}
                          onClick={() => handleReorder(b.banner_id, "up")}
                          className="fabric-button fabric-button--ghost"
                          style={{ padding: "2px 8px", fontSize: 12 }}
                        >
                          ↑
                        </button>
                        <span className="psf-staff__mono">
                          {b.display_order}
                        </span>
                        <button
                          type="button"
                          disabled={acting || idx === data.items.length - 1}
                          onClick={() => handleReorder(b.banner_id, "down")}
                          className="fabric-button fabric-button--ghost"
                          style={{ padding: "2px 8px", fontSize: 12 }}
                        >
                          ↓
                        </button>
                      </div>
                    </td>
                    <td>
                      <Link href={`/dashboard/content/banners/${b.banner_id}`}>
                        <img
                          src={b.image_path}
                          alt=""
                          style={{
                            width: 120,
                            height: 68,
                            objectFit: "cover",
                            borderRadius: 6,
                            display: "block",
                          }}
                        />
                      </Link>
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/content/banners/${b.banner_id}`}
                        className="psf-staff__name-link"
                      >
                        {b.title_en || (
                          <em style={{ color: "var(--fabric-gray-400)" }}>
                            untitled
                          </em>
                        )}
                      </Link>
                    </td>
                    <td
                      style={{
                        color: "var(--fabric-gray-600)",
                        fontSize: "0.9em",
                      }}
                    >
                      {b.subtitle_en || "—"}
                    </td>
                    <td
                      className="psf-page__note"
                      style={{ fontSize: "0.8em" }}
                    >
                      {b.starts_at || b.ends_at ? (
                        <>
                          {b.starts_at
                            ? new Date(b.starts_at).toLocaleDateString()
                            : "any"}
                          {" → "}
                          {b.ends_at
                            ? new Date(b.ends_at).toLocaleDateString()
                            : "any"}
                        </>
                      ) : (
                        "always"
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleToggle(b.banner_id)}
                        className={`psf-staff__status psf-staff__status--${b.is_active ? "active" : "inactive"}`}
                        style={{ cursor: "pointer", border: "none" }}
                      >
                        {b.is_active ? "active" : "inactive"}
                      </button>
                    </td>
                    <td>
                      <Link
                        href={`/dashboard/content/banners/${b.banner_id}`}
                        className="psf-staff__row-action"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        textAlign: "center",
                        color: "var(--fabric-gray-500)",
                        padding: "var(--fabric-space-6)",
                      }}
                    >
                      No banners yet. Click "+ New banner" to create the first
                      one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
