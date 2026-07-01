"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import "./RequestAssociationsBlock.css";

export default function RequestAssociationsBlock({
  slug,
  clusterName,
  currentLeaderName,
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    requester_name: "",
    requester_email: "",
    organization: "",
    phone: "",
    purpose: "",
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await api.requestClusterAssociations(slug, form);
      setResult({ ok: r.ok, message: r.message });
      if (r.ok) {
        setForm({
          requester_name: "",
          requester_email: "",
          organization: "",
          phone: "",
          purpose: "",
        });
        setTimeout(() => setOpen(false), 4000);
      }
    } catch (e) {
      setResult({ ok: false, message: e.body?.detail || e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="req-assoc">
      <div className="req-assoc__icon">
        <Icon name="info" size={28} color="#0f5132" />
      </div>
      <h2>Member associations — request access</h2>
      <p>
        The list of associations under the <strong>{clusterName}</strong>{" "}
        cluster is not publicly listed. To request access, send a quick note
        explaining your purpose — the cluster lead
        {currentLeaderName && <> ({currentLeaderName})</>} will review and
        respond directly.
      </p>

      {!open ? (
        <Button
          variant="primary"
          size="lg"
          onClick={() => setOpen(true)}
          iconRight={<Icon name="send" size={18} />}
        >
          Request list of associations
        </Button>
      ) : (
        <form onSubmit={handleSubmit} className="req-assoc__form">
          <div className="req-assoc__grid">
            <div className="req-assoc__field">
              <label>Your name *</label>
              <input
                type="text"
                required
                value={form.requester_name}
                onChange={(e) =>
                  setForm({ ...form, requester_name: e.target.value })
                }
              />
            </div>
            <div className="req-assoc__field">
              <label>Email *</label>
              <input
                type="email"
                required
                value={form.requester_email}
                onChange={(e) =>
                  setForm({ ...form, requester_email: e.target.value })
                }
              />
            </div>
            <div className="req-assoc__field">
              <label>Organization</label>
              <input
                type="text"
                value={form.organization}
                onChange={(e) =>
                  setForm({ ...form, organization: e.target.value })
                }
              />
            </div>
            <div className="req-assoc__field">
              <label>Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="req-assoc__field">
            <label>Purpose / context * (min 10 chars)</label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              placeholder="Briefly describe why you're requesting this list — research, partnership, business inquiry, etc."
            />
          </div>

          {result && (
            <div
              className={`req-assoc__msg req-assoc__msg--${result.ok ? "ok" : "err"}`}
            >
              {result.message}
            </div>
          )}

          <div className="req-assoc__actions">
            <Button
              variant="ghost"
              type="button"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy}
              iconRight={<Icon name="send" size={16} />}
            >
              {busy ? "Sending…" : "Send request"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
