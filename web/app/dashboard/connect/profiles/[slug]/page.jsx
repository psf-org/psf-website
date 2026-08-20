"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { getProfile, setProfileStatus } from "@/lib/connect/api";
import "../../connect.css";

function Row({ label, value }) {
  if (!value && value !== 0) return null;
  return (
    <div className="cn-detail__row">
      <span className="cn-detail__label">{label}</span>
      <span className="cn-detail__value">{value}</span>
    </div>
  );
}

export default function ConnectProfileDetailPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { accessToken } = useAuth();
  const [p, setP] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setP(await getProfile(accessToken, slug));
    } catch (e) {
      setError(e.message);
    }
  }, [accessToken, slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(status) {
    if (status === "rejected" && !confirm("Reject this profile?")) return;
    setBusy(true);
    setError(null);
    try {
      await setProfileStatus(accessToken, p.profile_id, { status });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <div className="psf-page">
        <div className="psf-auth__alert psf-auth__alert--error">{error}</div>
      </div>
    );
  if (!p)
    return (
      <div className="psf-page">
        <p className="psf-page__note">Loading…</p>
      </div>
    );

  const socials = Object.entries(p.socials || {}).filter(([, v]) => v);

  return (
    <div className="psf-page">
      <div className="psf-page__header cn-header">
        <div>
          <button
            type="button"
            className="fabric-button fabric-button--ghost"
            onClick={() => router.push("/dashboard/connect/profiles")}
          >
            ← Back to profiles
          </button>
          <h1 className="psf-page__title" style={{ marginTop: 8 }}>
            {p.display_name}
          </h1>
          <span className={`psf-staff__status psf-staff__status--${p.status}`}>
            {p.status}
          </span>
          {p.is_featured && <span className="cn-featured">★ featured</span>}
        </div>
        <div className="cn-actions">
          {p.status !== "verified" && (
            <button
              type="button"
              className="psf-auth__submit"
              style={{ maxWidth: 150 }}
              disabled={busy}
              onClick={() => act("verified")}
            >
              Verify
            </button>
          )}
          {p.status !== "rejected" && (
            <button
              type="button"
              className="fabric-button fabric-button--danger"
              disabled={busy}
              onClick={() => act("rejected")}
            >
              Reject
            </button>
          )}
        </div>
      </div>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Contact</h2>
        <div className="cn-detail">
          <Row label="Contact person" value={p.contact_name} />
          <Row label="Position" value={p.contact_position} />
          <Row label="Phone" value={p.phone} />
          <Row label="WhatsApp" value={p.whatsapp} />
          <Row label="Email" value={p.email} />
          <Row label="Preferred language" value={p.preferred_language} />
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Business</h2>
        <div className="cn-detail">
          <Row label="Legal name" value={p.legal_name} />
          <Row label="Type" value={p.profile_type} />
          <Row label="Tagline" value={p.tagline} />
          <Row label="Cluster" value={p.cluster} />
          <Row label="Year founded" value={p.year_founded} />
          <Row label="Employees" value={p.employee_band} />
          <Row
            label="PSF member"
            value={
              p.is_psf_member
                ? `Yes${p.membership_no ? ` (${p.membership_no})` : ""}`
                : "No"
            }
          />
          <Row label="TIN" value={p.tin} />
          <Row
            label="Exhibitor"
            value={
              p.is_exhibitor
                ? `Yes${p.stand_no ? ` — stand ${p.stand_no}` : ""}`
                : "No"
            }
          />
        </div>
      </section>

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Location</h2>
        <div className="cn-detail">
          <Row label="Country" value={p.country} />
          <Row label="Province/State" value={p.province_state} />
          <Row label="City" value={p.city} />
          <Row label="Address" value={p.address_line} />
          <Row label="Website" value={p.website} />
        </div>
      </section>

      {(p.about_en || p.offers_en || p.seeks_en) && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Profile</h2>
          {p.about_en && (
            <p className="psf-page__note">
              <strong>About:</strong> {p.about_en}
            </p>
          )}
          {p.offers_en && (
            <p className="psf-page__note">
              <strong>Offers:</strong> {p.offers_en}
            </p>
          )}
          {p.seeks_en && (
            <p className="psf-page__note">
              <strong>Seeks:</strong> {p.seeks_en}
            </p>
          )}
        </section>
      )}

      {socials.length > 0 && (
        <section className="psf-profile__section">
          <h2 className="psf-profile__section-title">Social</h2>
          <div className="cn-detail">
            {socials.map(([k, v]) => (
              <Row key={k} label={k} value={v} />
            ))}
          </div>
        </section>
      )}

      <section className="psf-profile__section">
        <h2 className="psf-profile__section-title">Meta</h2>
        <div className="cn-detail">
          <Row label="Source" value={p.source} />
          <Row
            label="Submitted"
            value={new Date(p.created_at).toLocaleString()}
          />
          {p.verified_at && (
            <Row
              label="Verified"
              value={new Date(p.verified_at).toLocaleString()}
            />
          )}
          {p.verified_by_name_cached && (
            <Row label="Verified by" value={p.verified_by_name_cached} />
          )}
        </div>
      </section>
    </div>
  );
}
