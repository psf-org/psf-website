"""Copy the current home-page banners and latest articles into the maintenance page's folder, so the page shows
real, recent content even while the API and the sites are down.

    api/.venv/bin/python tools/maint_snapshot.py            # writes /var/lib/psf/maint/snapshot.json and img/
    PSF_MAINT_DIR=/tmp/maint api/.venv/bin/python tools/maint_snapshot.py

Reads psf_apex with the URL from api/.env (APEX_DATABASE_URL_SYNC or APEX_DATABASE_URL) and images from UPLOAD_ROOT.
Images are resized to at most 1600 px wide. Run by tools/maintenance.sh on, and safe to run any time (e.g. daily).
"""
from __future__ import annotations

import json
import os
import re
import shutil
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from migrate import env

OUT = Path(os.environ.get("PSF_MAINT_DIR", "/var/lib/psf/maint"))
SOCIAL = {
    "x": "https://twitter.com/PSF_Rwanda",
    "facebook": "https://facebook.com/PSFRwanda",
    "linkedin": "https://linkedin.com/company/private-sector-federation-rwanda",
    "youtube": "https://youtube.com/@PSFRwanda",
    "instagram": "https://instagram.com/psf_rwanda",
}


def plain(text: str | None, limit: int = 180) -> str:
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text or "")
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"[#>*_`|~-]+", " ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= limit else t[: limit - 1].rsplit(" ", 1)[0] + "…"


def copy_image(src_path: str | None, uploads: Path, out: Path, name: str) -> str | None:
    if not src_path:
        return None
    rel = re.sub(r"^/?uploads/", "", src_path.split("?")[0]).lstrip("/")
    src = (uploads / rel).resolve()
    if not src.is_file() or uploads.resolve() not in src.parents:
        return None
    dest = out / "img" / f"{name}.jpg"
    try:
        from PIL import Image

        with Image.open(src) as im:
            im = im.convert("RGB")
            if im.width > 1600:
                im = im.resize((1600, round(im.height * 1600 / im.width)))
            im.save(dest, "JPEG", quality=80, optimize=True, progressive=True)
    except Exception:  # noqa: BLE001 — Pillow missing or odd file: copy as is
        dest = out / "img" / f"{name}{src.suffix.lower()}"
        shutil.copyfile(src, dest)
    return f"/_maint/img/{dest.name}"


def main() -> None:
    values = env()
    raw = values.get("APEX_DATABASE_URL_SYNC") or values.get("APEX_DATABASE_URL") or ""
    if not raw:
        sys.exit("APEX_DATABASE_URL is not set in api/.env")
    url = re.sub(r"^postgresql\+\w+://", "postgresql://", raw)
    up = values.get("UPLOAD_ROOT") or os.environ.get("UPLOAD_ROOT") or "./uploads"
    uploads = Path(up) if Path(up).is_absolute() else (ROOT / "api" / up)

    import psycopg

    with psycopg.connect(url) as conn:
        banners = conn.execute(
            """SELECT banner_id, title_en, subtitle_en, image_path, image_alt_en, link_url FROM banners
               WHERE is_active AND placement = 'homepage_hero'
                 AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
               ORDER BY display_order, banner_id LIMIT 3""").fetchall()
        articles = conn.execute(
            """SELECT article_id, title_en, excerpt_en, body_en, featured_image_path, published_at FROM articles
               WHERE status = 'published' AND is_public_visible AND published_at <= now()
               ORDER BY published_at DESC LIMIT 6""").fetchall()

    tmp = OUT.with_name(OUT.name + ".new")
    shutil.rmtree(tmp, ignore_errors=True)
    (tmp / "img").mkdir(parents=True)
    banner_list = [
        {"title": t, "subtitle": s, "image": copy_image(p, uploads, tmp, f"banner-{i}"), "alt": a or t or "",
         "link": link if link and re.match(r"^(https?://|/)", link) else None}
        for i, t, s, p, a, link in banners
    ]
    data = {
        "generated_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "social": SOCIAL,
        "banners": [b for b in banner_list if b["image"]],
        "articles": [
            {"title": t, "summary": plain(ex or body), "image": copy_image(p, uploads, tmp, f"article-{i}"),
             "date": d.date().isoformat() if d else None, "link": SOCIAL["x"]}
            for i, t, ex, body, p, d in articles
        ],
    }
    (tmp / "snapshot.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    if (OUT / "state.json").exists():
        shutil.copy2(OUT / "state.json", tmp / "state.json")
    old = OUT.with_name(OUT.name + ".old")
    shutil.rmtree(old, ignore_errors=True)
    if OUT.exists():
        OUT.rename(old)
    tmp.rename(OUT)
    shutil.rmtree(old, ignore_errors=True)
    print(f"snapshot: {len(data['banners'])} banners, {len(data['articles'])} articles → {OUT}")


if __name__ == "__main__":
    main()
