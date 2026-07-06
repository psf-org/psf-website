"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

export default function TradeMissionRegisterForm({
  slug,
  missionTitle,
  registrationUrl,
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    registrant_name: "",
    registrant_email: "",
    registrant_phone: "",
    company_name: "",
    job_title: "",
    industry: "",
    is_psf_member: false,
    objectives: "",
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  // External registration link — render a CTA only
  if (registrationUrl) {
    return (
      <a
        href={registrationUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          background: "var(--psf-orange)",
          color: "white",
          padding: "16px 24px",
          borderRadius: "var(--radius)",
          fontWeight: 700,
          fontSize: 16,
          transition: "background 0.15s",
        }}
      >
        Register externally <Icon name="arrowUpRight" size={18} />
      </a>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await api.registerTradeMissionInterest(slug, form);
      setResult({ ok: r.ok, message: r.message });
      if (r.ok)
        setForm({
          registrant_name: "",
          registrant_email: "",
          registrant_phone: "",
          company_name: "",
          job_title: "",
          industry: "",
          is_psf_member: false,
          objectives: "",
        });
    } catch (e) {
      setResult({ ok: false, message: e.body?.detail || e.message });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          background: "var(--psf-orange)",
          color: "white",
          padding: "16px 24px",
          borderRadius: "var(--radius)",
          fontWeight: 700,
          fontSize: 16,
          width: "100%",
        }}
      >
        Register interest <Icon name="arrowRight" size={18} />
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        background: "white",
        border: "1px solid var(--psf-ink-100)",
        borderRadius: "var(--radius-lg)",
        padding: "var(--s-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-3)",
      }}
    >
      <h4 style={{ margin: 0 }}>Register your interest</h4>
      <Field label="Name *">
        <input
          type="text"
          required
          value={form.registrant_name}
          onChange={(e) =>
            setForm({ ...form, registrant_name: e.target.value })
          }
        />
      </Field>
      <Field label="Email *">
        <input
          type="email"
          required
          value={form.registrant_email}
          onChange={(e) =>
            setForm({ ...form, registrant_email: e.target.value })
          }
        />
      </Field>
      <Field label="Phone">
        <input
          type="tel"
          value={form.registrant_phone}
          onChange={(e) =>
            setForm({ ...form, registrant_phone: e.target.value })
          }
        />
      </Field>
      <Field label="Company">
        <input
          type="text"
          value={form.company_name}
          onChange={(e) => setForm({ ...form, company_name: e.target.value })}
        />
      </Field>
      <Field label="Industry">
        <input
          type="text"
          value={form.industry}
          onChange={(e) => setForm({ ...form, industry: e.target.value })}
        />
      </Field>
      <Field label="Your objectives">
        <textarea
          rows={3}
          value={form.objectives}
          onChange={(e) => setForm({ ...form, objectives: e.target.value })}
          placeholder="What do you hope to achieve from this mission?"
        />
      </Field>
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontSize: 13,
          color: "var(--psf-ink-700)",
        }}
      >
        <input
          type="checkbox"
          checked={form.is_psf_member}
          onChange={(e) =>
            setForm({ ...form, is_psf_member: e.target.checked })
          }
        />
        I am a PSF member
      </label>

      {result && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "var(--radius)",
            fontSize: 13,
            background: result.ok ? "var(--psf-green-100)" : "#fee2e2",
            color: result.ok ? "var(--psf-green-800)" : "var(--psf-red-600)",
          }}
        >
          {result.message}
        </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={busy}
          fullWidth
          iconRight={<Icon name="send" size={16} />}
        >
          {busy ? "Submitting…" : "Submit"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label
        style={{ fontSize: 12, fontWeight: 600, color: "var(--psf-ink-700)" }}
      >
        {label}
      </label>
      <div
        style={{
          ":has(input, textarea):focus-within": {
            boxShadow: "0 0 0 3px var(--psf-green-100)",
          },
        }}
      >
        {/* Inputs inherit minimal styling — defined globally elsewhere or inline */}
        <style>{`
          input, textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--psf-ink-200);
                           border-radius: var(--radius); font-size: 14px; }
          input:focus, textarea:focus { outline: none; border-color: var(--psf-green-500);
                                        box-shadow: 0 0 0 3px var(--psf-green-100); }
        `}</style>
        {children}
      </div>
    </div>
  );
}
