"""GUIDE-031-Fix2: Highlights: short videos (reels) and links to PSF posts on social media, for the homepage strip
and the /highlights page.

Public (no login, small answers, cached by the site for 2 minutes):
  GET  /public/highlights?limit=&offset=&event=      published items, newest first (trending first)
  GET  /public/highlights/socials                    the PSF social links (Instagram, TikTok, X, YouTube, WhatsApp…)
  POST /public/highlights/{id}/view                  +1 view (once per visitor per item, counted by the site)

Staff with post_edit (content team):
  GET    /content/highlights                         every item, drafts included
  POST   /content/highlights                         a social link {kind: social, platform, source_url, title_en…}
  POST   /content/highlights/upload                  a video from a phone (multipart: file, title_en, look)
                                                     ≤ 500 MB and ≤ 60 s are kept (longer clips are cut at 60 s).
                                                     The API makes a 720p H.264 MP4 (+ poster) in the background;
                                                     a light, already-H.264 clip with no look is only re-packed.
  PATCH  /content/highlights/{id}                    titles, caption, status, trending, order, event, look (re-process)
  POST   /content/highlights/poster-upload           a portrait picture (WhatsApp status size) + optional link
  POST   /content/highlights/{id}/poster             replace the cover picture
  DELETE /content/highlights/{id}                    files go to uploads/_deleted (purged later)
  GET    /content/highlights/socials · PUT           edit the social links
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import shutil
import subprocess
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_privilege
from app.common.media import upload_root
from app.core.logging import log
from app.db.apex_session import ApexSessionLocal, get_apex_db
from app.models import Account
from app.services.images import ALLOWED_MIME, ImageException, process_image
from app.services.revalidate import revalidate_public

router = APIRouter(tags=["highlights"])

MAX_BYTES = 500 * 1024 * 1024          # GUIDE-031-Fix3: up to 500 MB from a phone
MAX_SECONDS = 60
PLATFORMS = ("psf", "instagram", "tiktok", "youtube", "x", "facebook", "whatsapp")
LOOKS = {   # light ffmpeg filters, cheap enough for a 60 s clip
    "original": None,
    "bright": "eq=brightness=0.05:contrast=1.06:saturation=1.12",
    "clean": "hqdn3d=1.5:1.5:6:6,unsharp=5:5:0.6:5:5:0.0,eq=contrast=1.04:saturation=1.05",
    "bw": "hue=s=0,eq=contrast=1.08",
}
VIDEO_MIME = {"video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/3gpp", "video/x-m4v"}
SOCIAL_KEYS = ("instagram", "tiktok", "x", "youtube", "facebook", "linkedin", "whatsapp")
_ONE = asyncio.Semaphore(1)            # one video at a time: the website stays fast while a clip is processed
_SOCIAL_HOSTS = {
    "instagram": ("instagram.com",), "tiktok": ("tiktok.com",), "youtube": ("youtube.com", "youtu.be"),
    "x": ("x.com", "twitter.com"), "facebook": ("facebook.com", "fb.watch"), "whatsapp": ("whatsapp.com", "wa.me"),
}
COLS = ("highlight_id, kind, title_en, title_fr, caption_en, caption_fr, platform, source_url, link_url, video_path, poster_path, "
        "duration_s, width, height, is_trending, event_id, published_at")
_LINK = re.compile(r"(https://[^\s<>\"']{4,490}|/(?!/)[A-Za-z0-9_./#?=&%-]{0,300})")   # never "//host"


def _link_ok(v: str | None) -> bool:
    return not v or bool(_LINK.fullmatch(v))


def _url_ok(platform: str, url: str | None) -> bool:
    if not url or not re.fullmatch(r"https://[^\s<>\"']{4,490}", url):
        return False
    host = re.sub(r"^https://(www\.|m\.|vm\.)?", "", url).split("/")[0].lower()
    hosts = _SOCIAL_HOSTS.get(platform)
    return True if hosts is None else any(host == h or host.endswith("." + h) for h in hosts)


def _row(r) -> dict:
    d = dict(r)
    for k in ("published_at", "created_at", "updated_at"):
        if d.get(k):
            d[k] = d[k].isoformat()
    if d.get("duration_s") is not None:
        d["duration_s"] = float(d["duration_s"])
    return d


# ------------------------------------------------------------------ public
@router.get("/public/highlights")
async def public_list(limit: int = Query(12, ge=1, le=48), offset: int = Query(0, ge=0, le=5000),
                      event: int | None = Query(None, ge=1), db: AsyncSession = Depends(get_apex_db)):
    where = "status = 'published'" + (" AND event_id = :ev" if event else "")
    p = {"lim": limit, "off": offset, "ev": event}
    total = (await db.execute(text(f"SELECT count(*) FROM highlights WHERE {where}"), p)).scalar_one()  # noqa: S608
    rows = (await db.execute(text(
        f"SELECT {COLS} FROM highlights WHERE {where} "  # noqa: S608
        "ORDER BY is_trending DESC, sort_order, published_at DESC LIMIT :lim OFFSET :off"), p)).mappings().all()
    return {"total": total, "items": [_row(r) for r in rows]}


async def _socials(db: AsyncSession) -> dict:
    v = (await db.execute(text("SELECT value FROM site_settings WHERE key = 'social'"))).scalar_one_or_none() or {}
    return {k: (v.get(k) or "") for k in SOCIAL_KEYS}


@router.get("/public/highlights/socials")
async def public_socials(db: AsyncSession = Depends(get_apex_db)):
    return {k: u for k, u in (await _socials(db)).items() if u}


@router.post("/public/highlights/{hid}/view", status_code=204)
async def count_view(hid: int, db: AsyncSession = Depends(get_apex_db)):
    await db.execute(text("UPDATE highlights SET views = views + 1 WHERE highlight_id = :h AND status = 'published'"), {"h": hid})
    await db.commit()


# ------------------------------------------------------------------ staff
@router.get("/content/highlights")
async def admin_list(db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("post_edit"))):
    rows = (await db.execute(text(
        f"SELECT {COLS}, status, processing, processing_note, look, sort_order, views, size_bytes, original_bytes, created_at, updated_at "  # noqa: S608
        "FROM highlights WHERE status <> 'archived' OR updated_at > now() - interval '90 days' "
        "ORDER BY (status = 'published') DESC, is_trending DESC, sort_order, created_at DESC LIMIT 200"))).mappings().all()
    return {"items": [_row(r) for r in rows]}


class SocialIn(BaseModel):
    platform: str = Field(pattern="^(instagram|tiktok|youtube|x|facebook|whatsapp)$")
    source_url: str = Field(max_length=500)
    title_en: str = Field(min_length=2, max_length=140)
    title_fr: str | None = Field(default=None, max_length=140)
    caption_en: str | None = Field(default=None, max_length=400)
    caption_fr: str | None = Field(default=None, max_length=400)
    event_id: int | None = Field(default=None, ge=1)


@router.post("/content/highlights", status_code=201)
async def add_social(body: SocialIn, db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("post_edit"))):
    if not _url_ok(body.platform, body.source_url):
        raise HTTPException(422, f"That link is not a {body.platform} link (https://…).")
    r = (await db.execute(text(
        "INSERT INTO highlights (kind, platform, source_url, title_en, title_fr, caption_en, caption_fr, event_id, created_by) "
        "VALUES ('social', :p, :u, :t, :tf, :c, :cf, :e, :by) RETURNING highlight_id"),
        {"p": body.platform, "u": body.source_url, "t": body.title_en.strip(), "tf": (body.title_fr or "").strip() or None,
         "c": (body.caption_en or "").strip() or None, "cf": (body.caption_fr or "").strip() or None,
         "e": body.event_id, "by": actor.user_id})).first()
    await db.commit()
    return {"highlight_id": r.highlight_id}


def _probe(path: str) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path],
                         capture_output=True, text=True, timeout=60, check=True).stdout
    info = json.loads(out)
    v = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
    if not v:
        raise ValueError("No video in that file")
    rot = 0
    for sd in v.get("side_data_list") or []:
        if "rotation" in sd:
            rot = abs(int(sd["rotation"])) % 180
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    if rot == 90:
        w, h = h, w
    return {"duration": float(info.get("format", {}).get("duration") or v.get("duration") or 0), "codec": v.get("codec_name"),
            "w": w, "h": h, "bitrate": int(info.get("format", {}).get("bit_rate") or 0),
            "audio": any(s.get("codec_type") == "audio" for s in info.get("streams", []))}


def _transcode(src: str, out_dir: Path, look: str) -> dict:
    """Make a web MP4 (≤ 720 px on the short side, H.264 + AAC, fast start) and a poster. Runs in a worker thread."""
    p = _probe(src)
    if p["duration"] <= 0.3:
        raise ValueError("The clip is too short")
    dur = min(p["duration"], MAX_SECONDS)
    name = uuid.uuid4().hex[:16]
    mp4, poster_jpg = out_dir / f"{name}.mp4", out_dir / f".{name}.jpg"
    light = p["codec"] == "h264" and min(p["w"], p["h"]) <= 1080 and p["bitrate"] and p["bitrate"] <= 3_500_000
    common = ["-y", "-hide_banner", "-loglevel", "error", "-i", src, "-t", f"{dur:.2f}", "-map_metadata", "-1", "-movflags", "+faststart"]
    if look == "original" and light and p["duration"] <= MAX_SECONDS:
        cmd = ["ffmpeg", *common, "-c", "copy"]           # already light: keep the original pictures, only re-pack
    else:
        vf = "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)':flags=lanczos"
        if LOOKS.get(look):
            vf += "," + LOOKS[look]
        cmd = ["nice", "-n", "10", "ffmpeg", *common, "-vf", vf + ",format=yuv420p", "-c:v", "libx264", "-preset", "veryfast",
               "-crf", "24", "-maxrate", "2500k", "-bufsize", "5000k", "-threads", "2", "-r", "30"]
        cmd += ["-c:a", "aac", "-b:a", "96k", "-ac", "2"] if p["audio"] else ["-an"]
    subprocess.run([*cmd, str(mp4)], check=True, timeout=900, capture_output=True)
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", f"{min(1.0, dur / 3):.2f}", "-i", str(mp4),
                    "-frames:v", "1", "-vf", "scale='min(720,iw)':-2", "-q:v", "4", str(poster_jpg)],
                   check=True, timeout=60, capture_output=True)
    q = _probe(str(mp4))
    return {"mp4": mp4, "poster": poster_jpg, "duration": round(min(q["duration"] or dur, MAX_SECONDS), 1),
            "w": q["w"], "h": q["h"], "size": mp4.stat().st_size, "cut": p["duration"] > MAX_SECONDS + 0.5}


async def _process(hid: int, src: str, look: str, original_bytes: int) -> None:
    out_dir = upload_root() / "highlights" / datetime.now(timezone.utc).strftime("%Y%m")
    out_dir.mkdir(parents=True, exist_ok=True)
    note, ok, res = None, False, None
    async with _ONE:
        try:
            res = await asyncio.to_thread(_transcode, src, out_dir, look)
            with open(res["poster"], "rb") as f:
                poster_path, *_ = process_image(f.read(), kind=f"highlights/{out_dir.name}", max_width=720, max_height=1280, quality=80)
            ok = True
            if res["cut"]:
                note = f"Cut at {MAX_SECONDS} seconds."
        except (subprocess.SubprocessError, ValueError, OSError, ImageException) as e:
            note = (f"Could not process this video: {type(e).__name__}"
                    + (f" ({e})" if isinstance(e, ValueError) else ""))[:300]
            log.warning("highlight.process_failed", highlight_id=hid, error=str(e)[:300])
        finally:
            for f in [src] + ([str(res["poster"])] if res else []):
                try:
                    os.unlink(f)
                except OSError:
                    pass
    async with ApexSessionLocal() as db:
        if ok:
            os.chmod(res["mp4"], 0o644)
            rel = "/uploads/" + str(res["mp4"].relative_to(upload_root()))
            old = (await db.execute(text("SELECT video_path FROM highlights WHERE highlight_id = :h"), {"h": hid})).scalar_one_or_none()
            await db.execute(text(
                "UPDATE highlights SET video_path = :v, poster_path = coalesce(:pp, poster_path), duration_s = :d, width = :w, "
                "height = :hh, size_bytes = :s, original_bytes = :o, processing = 'ready', processing_note = :n, updated_at = now() "
                "WHERE highlight_id = :h"),
                {"v": rel, "pp": poster_path, "d": res["duration"], "w": res["w"], "hh": res["h"], "s": res["size"],
                 "o": original_bytes, "n": note, "h": hid})
            if old and old != rel:
                _retire(old)
        else:
            await db.execute(text("UPDATE highlights SET processing = 'failed', processing_note = :n, status = 'draft', "
                                  "published_at = NULL, updated_at = now() WHERE highlight_id = :h AND video_path IS NULL"),
                             {"n": note, "h": hid})
            await db.execute(text("UPDATE highlights SET processing = 'ready', processing_note = :n, updated_at = now() "
                                  "WHERE highlight_id = :h AND video_path IS NOT NULL"), {"n": note, "h": hid})
        await db.commit()
    await revalidate_public(tags=("highlights",))


def _retire(public_path: str | None) -> None:
    """Move a replaced or deleted file to uploads/_deleted (never served, purged later)."""
    if not public_path or not public_path.startswith("/uploads/highlights/"):
        return
    root = upload_root()
    src = (root / public_path.removeprefix("/uploads/")).resolve()
    if root in src.parents and src.is_file():
        dst = root / "_deleted" / "highlights"
        dst.mkdir(parents=True, exist_ok=True)
        try:
            shutil.move(str(src), str(dst / src.name))
        except OSError:
            pass


async def _save_upload(file: UploadFile) -> tuple[str, int]:
    tmp_dir = upload_root() / "_incoming"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=tmp_dir, prefix="hl-", suffix=".bin")
    size = 0
    try:
        with os.fdopen(fd, "wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_BYTES:
                    raise HTTPException(413, "The video is larger than 500 MB.")
                out.write(chunk)
    except BaseException:
        os.unlink(tmp)
        raise
    if size < 10_000:
        os.unlink(tmp)
        raise HTTPException(422, "That file is empty or not a video.")
    return tmp, size


@router.post("/content/highlights/upload", status_code=202)
async def upload_video(tasks: BackgroundTasks, file: UploadFile = File(...), title_en: str = Form(..., min_length=2, max_length=140),
                       title_fr: str | None = Form(None, max_length=140), caption_en: str | None = Form(None, max_length=400),
                       look: str = Form("original", pattern="^(original|bright|clean|bw)$"),
                       event_id: int | None = Form(None, ge=1),
                       db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("post_edit"))):
    if shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None:
        raise HTTPException(503, "Video processing is not installed on the server (ffmpeg).")
    if (file.content_type or "").split(";")[0] not in VIDEO_MIME:
        raise HTTPException(415, "Use an MP4, MOV (iPhone), WebM or 3GP video.")
    tmp, size = await _save_upload(file)
    try:
        p = await asyncio.to_thread(_probe, tmp)
    except (subprocess.SubprocessError, ValueError, OSError, json.JSONDecodeError):
        os.unlink(tmp)
        raise HTTPException(422, "That file is not a video we can read.") from None
    r = (await db.execute(text(
        "INSERT INTO highlights (kind, platform, title_en, title_fr, caption_en, look, processing, original_bytes, event_id, created_by, "
        "  duration_s, width, height) VALUES ('video', 'psf', :t, :tf, :c, :l, 'processing', :o, :e, :by, :d, :w, :h) "
        "RETURNING highlight_id"),
        {"t": title_en.strip(), "tf": (title_fr or "").strip() or None, "c": (caption_en or "").strip() or None, "l": look,
         "o": size, "e": event_id, "by": actor.user_id, "d": round(min(p["duration"], MAX_SECONDS), 1) or None,
         "w": p["w"] or None, "h": p["h"] or None})).first()
    await db.commit()
    tasks.add_task(_process, r.highlight_id, tmp, look, size)
    return {"highlight_id": r.highlight_id, "processing": "processing",
            "message": "Uploaded. The video is being prepared (about a minute); it appears in the list when ready."
                       + (f" It is longer than {MAX_SECONDS} s: only the first {MAX_SECONDS} s are kept." if p["duration"] > MAX_SECONDS + 0.5 else "")}


@router.post("/content/highlights/poster-upload", status_code=201)
async def upload_poster(file: UploadFile = File(...), title_en: str = Form(..., min_length=2, max_length=140),
                        title_fr: str | None = Form(None, max_length=140), caption_en: str | None = Form(None, max_length=400),
                        link_url: str | None = Form(None, max_length=500), event_id: int | None = Form(None, ge=1),
                        db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("post_edit"))):
    """GUIDE-031-Fix3: a portrait picture (WhatsApp-status size) with an optional "Learn more" link."""
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(400, "Use a JPEG, PNG or WebP picture.")
    link = (link_url or "").strip() or None
    if not _link_ok(link):
        raise HTTPException(422, "The link must be a page of this site (/services/…) or start with https://")
    try:
        path, w, h, size = process_image(await file.read(), kind=f"highlights/{datetime.now(timezone.utc):%Y%m}",
                                         max_width=1080, max_height=1920, quality=82)
    except ImageException as e:
        raise HTTPException(400, str(e)) from None
    r = (await db.execute(text(
        "INSERT INTO highlights (kind, platform, title_en, title_fr, caption_en, poster_path, link_url, width, height, size_bytes, "
        "  event_id, created_by) VALUES ('poster', 'psf', :t, :tf, :c, :p, :l, :w, :h, :s, :e, :by) RETURNING highlight_id"),
        {"t": title_en.strip(), "tf": (title_fr or "").strip() or None, "c": (caption_en or "").strip() or None, "p": path,
         "l": link, "w": w, "h": h, "s": size, "e": event_id, "by": actor.user_id})).first()
    await db.commit()
    return {"highlight_id": r.highlight_id, "poster_path": path}


class HighlightPatch(BaseModel):
    title_en: str | None = Field(default=None, min_length=2, max_length=140)
    title_fr: str | None = Field(default=None, max_length=140)
    caption_en: str | None = Field(default=None, max_length=400)
    caption_fr: str | None = Field(default=None, max_length=400)
    source_url: str | None = Field(default=None, max_length=500)
    link_url: str | None = Field(default=None, max_length=500)       # "Learn more" (posters, videos)
    status: str | None = Field(default=None, pattern="^(draft|published|archived)$")
    is_trending: bool | None = None
    sort_order: int | None = Field(default=None, ge=-1000, le=1000)
    event_id: int | None = Field(default=None, ge=0)          # 0 = no event
    look: str | None = Field(default=None, pattern="^(original|bright|clean|bw)$")


@router.patch("/content/highlights/{hid}")
async def update(hid: int, body: HighlightPatch, tasks: BackgroundTasks, db: AsyncSession = Depends(get_apex_db),
                 _: Account = Depends(require_privilege("post_edit"))):
    cur = (await db.execute(text("SELECT * FROM highlights WHERE highlight_id = :h FOR UPDATE"), {"h": hid})).mappings().first()
    if not cur:
        raise HTTPException(404, "Highlight not found")
    data = body.model_dump(exclude_unset=True)
    if "source_url" in data and (cur["kind"] != "social" or not _url_ok(cur["platform"], data["source_url"])):
        raise HTTPException(422, f"That link is not a {cur['platform']} link (https://…).")
    if "link_url" in data and not _link_ok((data["link_url"] or "").strip() or None):
        raise HTTPException(422, "The link must be a page of this site (/services/…) or start with https://")
    if data.get("status") == "published" and cur["processing"] != "ready":
        raise HTTPException(409, "The video is still being prepared (or failed): publish it when it is ready.")
    reprocess = cur["kind"] == "video" and data.get("look") and data["look"] != cur["look"] and cur["video_path"]
    if reprocess and cur["processing"] == "processing":
        raise HTTPException(409, "The video is still being prepared.")
    sets, p = ["updated_at = now()"], {"h": hid}
    for k, v in data.items():
        if k == "event_id":
            v = v or None
        if isinstance(v, str):
            v = v.strip() or (None if k != "title_en" else v)
        sets.append(f"{k} = :{k}")
        p[k] = v
    if data.get("status") == "published" and not cur["published_at"]:
        sets.append("published_at = now()")
    if reprocess:
        sets.append("processing = 'processing'")
    await db.execute(text(f"UPDATE highlights SET {', '.join(sets)} WHERE highlight_id = :h"), p)  # noqa: S608
    await db.commit()
    if reprocess:   # a new look: re-make from the web copy (the phone original is not kept)
        src = (upload_root() / cur["video_path"].removeprefix("/uploads/")).resolve()
        tmp_dir = upload_root() / "_incoming"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        tmp = tmp_dir / f"hl-{uuid.uuid4().hex[:12]}.mp4"
        shutil.copyfile(src, tmp)
        tasks.add_task(_process, hid, str(tmp), data["look"], cur["original_bytes"] or 0)
    return {"ok": True}


@router.post("/content/highlights/{hid}/poster")
async def poster(hid: int, file: UploadFile = File(...), db: AsyncSession = Depends(get_apex_db),
                 _: Account = Depends(require_privilege("post_edit"))):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(400, "Use a JPEG, PNG or WebP picture.")
    old = (await db.execute(text("SELECT poster_path FROM highlights WHERE highlight_id = :h"), {"h": hid})).first()
    if old is None:
        raise HTTPException(404, "Highlight not found")
    try:
        path, *_ = process_image(await file.read(), kind=f"highlights/{datetime.now(timezone.utc):%Y%m}", max_width=720, max_height=1280, quality=80)
    except ImageException as e:
        raise HTTPException(400, str(e)) from None
    await db.execute(text("UPDATE highlights SET poster_path = :p, updated_at = now() WHERE highlight_id = :h"), {"p": path, "h": hid})
    await db.commit()
    if old.poster_path and old.poster_path != path:
        _retire(old.poster_path)
    return {"poster_path": path}


@router.delete("/content/highlights/{hid}", status_code=204)
async def delete(hid: int, db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("post_delete"))):
    r = (await db.execute(text("DELETE FROM highlights WHERE highlight_id = :h RETURNING video_path, poster_path"), {"h": hid})).first()
    if r is None:
        raise HTTPException(404, "Highlight not found")
    await db.commit()
    _retire(r.video_path)
    _retire(r.poster_path)


@router.get("/content/highlights/socials")
async def get_socials(db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("post_edit"))):
    return await _socials(db)


class SocialsIn(BaseModel):
    instagram: str = ""
    tiktok: str = ""
    x: str = ""
    youtube: str = ""
    facebook: str = ""
    linkedin: str = ""
    whatsapp: str = ""


@router.put("/content/highlights/socials")
async def put_socials(body: SocialsIn, db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("post_edit"))):
    hosts = {**_SOCIAL_HOSTS, "linkedin": ("linkedin.com",)}
    clean = {}
    for k, v in body.model_dump().items():
        v = (v or "").strip()
        if v and not (re.fullmatch(r"https://[^\s<>\"']{4,300}", v)
                      and any(h in re.sub(r"^https://(www\.)?", "", v).split("/")[0].lower() for h in hosts[k])):
            raise HTTPException(422, f"The {k} link must start with https:// and be a {k} address.")
        clean[k] = v
    await db.execute(text(
        "INSERT INTO site_settings (key, value, updated_by, updated_at) VALUES ('social', CAST(:v AS jsonb), :by, now()) "
        "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()"),
        {"v": json.dumps(clean), "by": actor.user_id})
    await db.commit()
    return clean
