import json
import os
import platform
import socket
import ssl
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.engines import get_accounts_db, get_apex_db
from app.models import Account
from app.models.people import SecurityNotice
from app.modules.rbac import ClientIP, require_privilege

router = APIRouter(prefix="/admin/system", tags=["system"])
Monitor = Depends(require_privilege("system_monitor"))
PROC = Path(os.environ.get("PSF_PROC_ROOT", "/proc"))


def _read(path: Path) -> str:
    try:
        return path.read_text()
    except OSError:
        return ""


def memory() -> dict:
    info = {}
    for line in _read(PROC / "meminfo").splitlines():
        k, _, v = line.partition(":")
        if v.strip().endswith("kB"):
            info[k] = int(v.split()[0]) * 1024
    total, avail = info.get("MemTotal", 0), info.get("MemAvailable", 0)
    swap_t, swap_f = info.get("SwapTotal", 0), info.get("SwapFree", 0)
    return {"total": total, "used": total - avail, "available": avail, "percent": round(100 * (total - avail) / total, 1) if total else 0,
            "swap_total": swap_t, "swap_used": swap_t - swap_f}


def cpu() -> dict:
    load = _read(PROC / "loadavg").split()
    cores = os.cpu_count() or 1
    l1 = float(load[0]) if load else 0.0
    return {"cores": cores, "load_1": l1, "load_5": float(load[1]) if len(load) > 1 else 0.0,
            "load_15": float(load[2]) if len(load) > 2 else 0.0, "percent": round(min(100.0, 100 * l1 / cores), 1)}


def disk(path: str) -> dict:
    try:
        st = os.statvfs(path)
    except OSError:
        return {"path": path, "total": 0, "used": 0, "free": 0, "percent": 0}
    total, free = st.f_blocks * st.f_frsize, st.f_bavail * st.f_frsize
    used = total - st.f_bfree * st.f_frsize
    return {"path": path, "total": total, "used": used, "free": free, "percent": round(100 * used / total, 1) if total else 0}


def dir_size(path: Path, limit: int = 200_000) -> dict:
    total = files = 0
    stack = [path]
    while stack and files < limit:
        try:
            with os.scandir(stack.pop()) as it:
                for e in it:
                    if e.is_dir(follow_symlinks=False):
                        stack.append(Path(e.path))
                    elif e.is_file(follow_symlinks=False):
                        total += e.stat(follow_symlinks=False).st_size
                        files += 1
        except OSError:
            continue
    return {"bytes": total, "files": files, "truncated": files >= limit}


def addresses() -> list[dict]:
    out = []
    try:
        host = socket.gethostname()
        for fam, _, _, _, addr in socket.getaddrinfo(host, None):
            ip = addr[0]
            if not ip.startswith("127.") and ip != "::1" and {"ip": ip} not in out:
                out.append({"ip": ip, "family": "IPv6" if fam == socket.AF_INET6 else "IPv4"})
    except OSError:
        pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
            if all(a["ip"] != ip for a in out):
                out.insert(0, {"ip": ip, "family": "IPv4", "primary": True})
    except OSError:
        pass
    return out


def os_info() -> dict:
    rel = dict(line.split("=", 1) for line in _read(Path("/etc/os-release")).splitlines() if "=" in line)
    updates = _read(Path("/var/lib/update-notifier/updates-available")).strip()
    pending = security = None
    for line in updates.splitlines():
        words = line.split()
        if words and words[0].isdigit():
            if "security" in line:
                security = int(words[0])
            elif "update" in line and pending is None:
                pending = int(words[0])
    uptime = float((_read(PROC / "uptime").split() or ["0"])[0])
    return {"name": rel.get("PRETTY_NAME", platform.system()).strip('"'), "kernel": platform.release(),
            "hostname": socket.gethostname(), "python": platform.python_version(), "uptime_seconds": int(uptime),
            "updates_pending": pending, "security_updates": security,
            "reboot_required": Path("/var/run/reboot-required").exists(),
            "release_eol_hint": {"24.04": "Ubuntu 24.04 LTS is supported until 2029", "26.04": "Ubuntu 26.04 LTS is supported until 2031"}
            .get(rel.get("VERSION_ID", "").strip('"'))}


def backups() -> dict:
    root = Path(settings.BACKUP_DIR)
    manifest = root / "latest.json"
    files = sorted((p for p in root.glob("*/*") if p.is_file() and p.suffix in (".gz", ".zst", ".tar", ".sql")),
                   key=lambda p: p.stat().st_mtime, reverse=True) if root.is_dir() else []
    latest = json.loads(_read(manifest) or "{}") if manifest.exists() else {}
    newest = files[0].stat().st_mtime if files else None
    age_h = round((time.time() - newest) / 3600, 1) if newest else None
    return {"dir": str(root), "exists": root.is_dir(), "count": len(files), "bytes": sum(p.stat().st_size for p in files),
            "latest_at": datetime.fromtimestamp(newest, timezone.utc).isoformat() if newest else None, "age_hours": age_h,
            "healthy": age_h is not None and age_h <= settings.BACKUP_MAX_AGE_HOURS, "max_age_hours": settings.BACKUP_MAX_AGE_HOURS,
            "offsite": latest.get("offsite"), "last_run": latest,
            "recent": [{"name": f"{p.parent.name}/{p.name}", "bytes": p.stat().st_size,
                        "at": datetime.fromtimestamp(p.stat().st_mtime, timezone.utc).isoformat()} for p in files[:12]]}


CERT_NAMES = ("psf.org.rw", "www.psf.org.rw", "accounts.psf.org.rw", "booking.psf.org.rw", "ai.psf.org.rw", "members.psf.org.rw")


def _served_cert(name: str) -> dict:
    """What nginx on this server really answers for `name` (asked locally with SNI): issuer, days left, kind."""
    from cryptography import x509
    from cryptography.x509.oid import NameOID
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    try:
        with socket.create_connection((settings.CERT_CHECK_HOST, 443), timeout=2) as raw, \
                ctx.wrap_socket(raw, server_hostname=name) as tls:
            der = tls.getpeercert(binary_form=True)
    except OSError as exc:
        return {"name": name, "ok": False, "error": type(exc).__name__}
    cert = x509.load_der_x509_certificate(der)
    def cn(n):
        got = n.get_attributes_for_oid(NameOID.ORGANIZATION_NAME) or n.get_attributes_for_oid(NameOID.COMMON_NAME)
        return str(got[0].value) if got else ""
    issuer, subject = cn(cert.issuer), cn(cert.subject)
    end = cert.not_valid_after_utc
    days = (end - datetime.now(timezone.utc)).days
    kind = ("temporary" if cert.issuer == cert.subject else
            "free" if "let's encrypt" in issuer.lower() else "paid")
    return {"name": name, "ok": days >= 0 and kind != "temporary", "issuer": issuer or subject, "kind": kind,
            "days_left": days, "expires": end.isoformat()}


def certificates() -> dict:
    """GUIDE-028C: the dashboard warns when the certificate is temporary, expiring, or the paid one fell back to free."""
    mode = (_read(Path("/etc/psf/ssl-mode")) or "free").strip() or "free"
    certs = [_served_cert(n) for n in CERT_NAMES]
    worst = min((c.get("days_left", -1) for c in certs), default=-1)
    problems = []
    if any(c.get("kind") == "temporary" for c in certs):
        problems.append("A temporary certificate is in use: browsers show \"not private\". On the server: sudo bash "
                        "/opt/apps/psf-site/ops/server/bootstrap.sh certs")
    if any(not c.get("ok") and c.get("error") for c in certs):
        problems.append("A site does not answer on HTTPS (sudo psf status).")
    if mode == "paid" and any(c.get("kind") == "free" for c in certs):
        problems.append("Paid certificate expected but the free one is serving (expired or broken paid file): renew with AOS, "
                        "then sudo psf ssl install.")
    if any(c.get("days_left", 0) < 0 for c in certs if not c.get("error")):
        problems.append("A certificate has expired: browsers block the site. On the server: sudo psf ssl")
    elif 0 <= worst < 21:
        problems.append(f"A certificate ends in {worst} days.")
    return {"mode": mode, "golive": bool(_read(Path("/etc/psf/golive")).strip()), "worst_days": worst,
            "items": certs, "problems": problems, "healthy": not problems}


async def _db(db: AsyncSession) -> dict:
    size = (await db.execute(text("SELECT current_database(), pg_database_size(current_database())"))).first()
    tables = (await db.execute(text(
        "SELECT c.relname, pg_total_relation_size(c.oid) b, coalesce(s.n_live_tup, 0) FROM pg_class c "
        "JOIN pg_namespace n ON n.oid = c.relnamespace LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid "
        "WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY 2 DESC LIMIT 8"))).all()
    conns = (await db.execute(text("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()"))).scalar_one()
    return {"name": size[0], "bytes": int(size[1]), "connections": int(conns),
            "top_tables": [{"name": t[0], "bytes": int(t[1]), "rows": int(t[2])} for t in tables]}


@router.get("/health")
async def health(ip: ClientIP, _: Account = Monitor, db: AsyncSession = Depends(get_accounts_db),
                 apex: AsyncSession = Depends(get_apex_db)):
    upload_root = Path(settings.UPLOAD_ROOT).resolve()
    version = (await db.execute(text("SHOW server_version"))).scalar_one()
    return {"generated_at": datetime.now(timezone.utc).isoformat(), "your_ip": ip, "server_ips": addresses(), "os": os_info(),
            "cpu": cpu(), "memory": memory(), "disks": [disk("/"), disk(str(upload_root))],
            "uploads": {"path": str(upload_root), **dir_size(upload_root)},
            "postgres": {"version": version, "databases": [await _db(db), await _db(apex)]}, "backups": backups(),
            "certificates": certificates() if (settings.CERT_CHECK if settings.CERT_CHECK is not None else settings.APP_ENV == "production") else None}


@router.get("/security")
async def security(_: Account = Monitor, db: AsyncSession = Depends(get_accounts_db)):
    failed = (await db.execute(text(
        "SELECT count(*) FILTER (WHERE attempted_at > now() - interval '24 hours'), count(*) FILTER (WHERE attempted_at > now() - interval '7 days') "
        "FROM login_attempts WHERE success = false"))).first()
    top = (await db.execute(text(
        "SELECT host(ip_address), count(*), max(attempted_at) FROM login_attempts WHERE success = false AND attempted_at > now() - interval '7 days' "
        "AND ip_address IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10"))).all()
    locked = (await db.execute(text("SELECT count(*) FROM accounts WHERE locked_until > now()"))).scalar_one()
    notices = (await db.execute(select(SecurityNotice).order_by(SecurityNotice.status != "open", SecurityNotice.created_at.desc())
                                .limit(100))).scalars().all()
    changes = (await db.execute(text("SELECT count(*) FROM access_changes WHERE created_at > now() - interval '7 days'"))).scalar_one()
    return {"failed_logins_24h": int(failed[0] or 0), "failed_logins_7d": int(failed[1] or 0), "locked_accounts": int(locked),
            "access_changes_7d": int(changes),
            "top_failed_ips": [{"ip": r[0], "count": int(r[1]), "last": r[2]} for r in top],
            "notices": [{k: getattr(n, k) for k in ("notice_id", "title", "body", "severity", "status", "created_at", "resolved_at")}
                        for n in notices]}


class NoticeIn(BaseModel):
    title: str = Field(min_length=4, max_length=200)
    body: str = Field(min_length=4, max_length=5000)
    severity: Literal["info", "low", "medium", "high", "critical"] = "info"


class NoticeStatus(BaseModel):
    status: Literal["open", "monitoring", "resolved"]


@router.post("/security/notices", status_code=201)
async def add_notice(body: NoticeIn, actor: Account = Monitor, db: AsyncSession = Depends(get_accounts_db)):
    n = SecurityNotice(**body.model_dump(), created_by_user_id=actor.user_id)
    db.add(n)
    await db.commit()
    return {"notice_id": n.notice_id}


@router.patch("/security/notices/{notice_id}")
async def set_notice(notice_id: int, body: NoticeStatus, _: Account = Monitor, db: AsyncSession = Depends(get_accounts_db)):
    n = await db.get(SecurityNotice, notice_id)
    if n is None:
        raise HTTPException(status_code=404, detail="Notice not found")
    n.status = body.status
    n.resolved_at = datetime.now(timezone.utc) if body.status == "resolved" else None
    await db.commit()
    return {"ok": True}


@router.get("/knowledge")
async def knowledge(_: Account = Monitor, db: AsyncSession = Depends(get_accounts_db), apex: AsyncSession = Depends(get_apex_db)):
    async def one(s: AsyncSession, sql: str) -> list:
        try:
            return list((await s.execute(text(sql))).first())
        except Exception:
            await s.rollback()
            return [0, 0]

    rows = [
        ("Published articles", "apex", "SELECT count(*), count(*) FILTER (WHERE published_at > now() - interval '1 year') FROM articles WHERE status = 'published'"),
        ("Events", "apex", "SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '1 year') FROM events"),
        ("Newsletters", "apex", "SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '1 year') FROM newsletters"),
        ("Clusters and associations", "apex", "SELECT (SELECT count(*) FROM clusters), (SELECT count(*) FROM associations)"),
        ("Success stories", "apex", "SELECT count(*), count(*) FILTER (WHERE status = 'published') FROM success_stories"),
        ("Visitor questions (AI inquiries)", "apex", "SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '30 days') FROM ai_inquiries"),
        ("Feedback and messages", "apex", "SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '30 days') FROM inbox_messages"),
        ("Staff profiles marked AI-indexable", "accounts", "SELECT count(*) FILTER (WHERE ai_indexable), count(*) FROM accounts WHERE status = 'active'"),
        ("Work log entries", "accounts", "SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '30 days') FROM work_entries"),
    ]
    out = []
    for label, src, sql in rows:
        a, b = await one(apex if src == "apex" else db, sql)
        out.append({"source": label, "database": f"psf_{src}", "total": int(a or 0), "secondary": int(b or 0)})
    return {"items": out, "policy": "Data stays on PSF servers. Nothing is sent to an outside AI service from this page."}
