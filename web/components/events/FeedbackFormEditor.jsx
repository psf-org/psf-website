"use client";
// GUIDE-031-Fix2: exhibition survey settings for one expo. Everything is optional for visitors; switch off what does
// not fit this expo. Up to 3 questions of your own (English, French optional), answered with text or Yes / No.
export default function FeedbackFormEditor({ value = {}, onChange }) {
  const v = { business: value.business !== false, membership: value.membership !== false, sms_thanks: value.sms_thanks === true,
    extra: Array.isArray(value.extra) ? value.extra : [] };
  const put = (k, x) => onChange({ ...v, [k]: x });
  const q = (i, k, x) => put("extra", v.extra.map((e, j) => (j === i ? { ...e, [k]: x } : e)));
  return (
    <div className="ffe">
      <label className="ffe__tog"><input type="checkbox" checked={v.business} onChange={(e) => put("business", e.target.checked)} />
        <span><b>Business questions for exhibitors</b><small>"Has the expo been worth it for your business?" (Yes / Partly / Not yet, no amounts), what would have helped, what they gained.</small></span></label>
      <label className="ffe__tog"><input type="checkbox" checked={v.membership} onChange={(e) => put("membership", e.target.checked)} />
        <span><b>PSF membership questions</b><small>Member or not, which category, would they like to know how to join, what they know about PSF.</small></span></label>
      <label className="ffe__tog"><input type="checkbox" checked={v.sms_thanks} onChange={(e) => put("sms_thanks", e.target.checked)} />
        <span><b>Thank-you SMS</b><small>One short SMS to people who leave a Rwandan phone number (once per number, at most 300 per expo).</small></span></label>
      <div className="ffe__qs">
        <b>Your own questions (up to 3)</b>
        {v.extra.map((e, i) => (
          <div key={i} className="ffe__q">
            <input className="fabric-input" maxLength={160} placeholder="Question in English" value={e.q || ""} onChange={(x) => q(i, "q", x.target.value)} />
            <input className="fabric-input" maxLength={160} placeholder="En français (facultatif)" value={e.q_fr || ""} onChange={(x) => q(i, "q_fr", x.target.value)} />
            <select className="fabric-input" value={e.type || "text"} onChange={(x) => q(i, "type", x.target.value)}>
              <option value="text">Short answer</option><option value="yesno">Yes / No</option>
            </select>
            <button type="button" className="fabric-button fabric-button--ghost" onClick={() => put("extra", v.extra.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
          </div>
        ))}
        {v.extra.length < 3 && <button type="button" className="fabric-button fabric-button--secondary" onClick={() => put("extra", [...v.extra, { q: "", q_fr: "", type: "text" }])}>+ Add a question</button>}
      </div>
      <style>{`
        .ffe { display: grid; gap: 10px; }
        .ffe__tog { display: flex; gap: 10px; align-items: flex-start; padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; cursor: pointer; }
        .ffe__tog input { margin-top: 3px; }
        .ffe__tog span { display: grid; gap: 2px; }
        .ffe__tog small { color: #64748b; font-size: 12.5px; }
        .ffe__qs { display: grid; gap: 8px; }
        .ffe__q { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) 140px 40px; gap: 8px; }
        @media (max-width: 760px) { .ffe__q { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </div>
  );
}
