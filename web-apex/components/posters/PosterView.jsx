"use client";

import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import { downloadPoster, posterAssets, posterSvg } from "@/lib/poster-svg";
import Icon from "@/components/common/Icon";

export default function PosterView({ poster, url }) {
  const { t } = useI18n();
  const [assets, setAssets] = useState({ logo: null, image: null });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    posterAssets(poster).then(setAssets).catch(() => {});
  }, [poster]);
  const svg = useMemo(() => posterSvg(poster, { ...assets, watermark: true }), [poster, assets]);
  const download = async () => {
    setBusy(true);
    try {
      await downloadPoster(poster);
      fetch(`/api/v1/public/posters/${poster.slug}/download`, { method: "POST" }).catch(() => {});
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: poster.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMsg(t("poster.copied"));
      }
    } catch {}
  };
  return (
    <div className="poster-view">
      <div className="poster-view__art" role="img" aria-label={poster.title} onContextMenu={(e) => e.preventDefault()}
        dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block" ') }} />
      <div className="poster-view__side">
        <h1>{poster.title}</h1>
        {poster.subtitle && <p className="poster-view__sub">{poster.subtitle}</p>}
        <dl>
          {poster.date_text && <div><dt>When</dt><dd>{poster.date_text}</dd></div>}
          {poster.venue && <div><dt>Where</dt><dd>{poster.venue}</dd></div>}
          {poster.contact_text && <div><dt>Contact</dt><dd>{poster.contact_text}</dd></div>}
        </dl>
        <div className="poster-view__actions">
          <button type="button" className="btn btn--primary" onClick={download} disabled={busy}><Icon name="download" size={16} color="#fff" /> {t("poster.download")}</button>
          <button type="button" className="btn btn--secondary" onClick={share}>{msg || t("poster.share")}</button>
          {poster.cta_url && poster.cta_text && <a className="btn btn--secondary" href={poster.cta_url}>{poster.cta_text}</a>}
        </div>
        <p className="poster-view__rights">{t("poster.rights")} <a href="/copyright">Copyright</a></p>
      </div>
    </div>
  );
}
