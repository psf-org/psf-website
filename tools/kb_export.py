#!/usr/bin/env python3
"""
PSF KB exporter.

Writes every tracked source file of api/, web/ and web-apex/ into paste-ready
text files for the Claude project knowledge base.

Each file gets a "### FILE:" header plus an auto-summary (routes, models,
endpoints called, Next.js route). The code is compacted (blank lines removed,
JS/CSS indentation stripped, Python indentation shrunk to 1 space per level).

.env values are redacted except for a safe allowlist. Database passwords
inside URLs are masked.

Run from the repo root (the folder that holds api/, web/, web-apex/):
    python3 tools/kb_export.py
    python3 tools/kb_export.py --out ~/psf-kb --max-kb 300 --full

Read-only: it never modifies the repo.
"""
import argparse
import datetime
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

APPS = ["api", "web", "web-apex"]

SKIP_NAMES = {
    "pnpm-lock.yaml", "package-lock.json", "yarn.lock", "poetry.lock",
    "pnpm-workspace.yaml", ".DS_Store", "next-env.d.ts",
}
SKIP_DIRS = {
    "node_modules", ".next", ".venv", "venv", "__pycache__", "uploads", ".git",
    "dist", "build", ".turbo", ".pytest_cache", ".mypy_cache", "coverage", "out",
}
BINARY_EXT = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".avif", ".bmp", ".tiff",
    ".woff", ".woff2", ".ttf", ".otf", ".eot", ".pdf", ".doc", ".docx", ".xls",
    ".xlsx", ".ppt", ".pptx", ".odt", ".zip", ".gz", ".tgz", ".rar", ".7z",
    ".mp4", ".mp3", ".wav", ".mov", ".webm", ".pyc", ".so", ".db", ".sqlite",
    ".map", ".dump", ".bak",
}
TEXT_EXT = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css", ".scss",
    ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".md", ".txt", ".sql",
    ".sh", ".conf", ".html", ".mako", ".svg", ".env", "",
}
SAFE_ENV_KEYS = {
    "APP_ENV", "DEBUG", "CORS_ORIGINS", "UPLOAD_ROOT", "JWT_ALGORITHM",
    "JWT_ISSUER", "JWT_AUDIENCE", "ACCESS_TOKEN_EXPIRE_MINUTES",
    "REFRESH_TOKEN_EXPIRE_DAYS", "REFRESH_TOKEN_COOKIE_SECURE",
    "REFRESH_TOKEN_COOKIE_NAME", "REFRESH_TOKEN_COOKIE_DOMAIN", "PORT",
    "HOST", "LOG_LEVEL", "TZ", "NODE_ENV", "PUBLIC_BASE_URL", "SITE_URL",
}
MAX_FILE_BYTES = 150_000

DB_URL_PW = re.compile(r"((?:postgres(?:ql)?|mysql)(?:\+\w+)?://[^:/\s\"']+:)([^@\s\"']+)@")
INLINE_SECRET = re.compile(
    r"""((?:SECRET_KEY|PASSWORD|API_KEY|TOKEN|PRIVATE_KEY)\w*\s*[:=]\s*["'])([^"']{6,})(["'])""",
    re.IGNORECASE,
)


def sh(cmd, cwd):
    try:
        return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, check=False).stdout.strip()
    except FileNotFoundError:
        return ""


def list_files(repo: Path, app: str):
    tracked = sh(["git", "ls-files", app], repo).splitlines()
    untracked = sh(["git", "ls-files", "--others", "--exclude-standard", app], repo).splitlines()
    env_like = [str(p.relative_to(repo)) for p in (repo / app).glob(".env*") if p.is_file()]
    seen, out = set(), []
    for f in tracked + untracked + env_like:
        if f and f not in seen:
            seen.add(f)
            out.append(f)
    if not out and (repo / app).is_dir():
        for p in (repo / app).rglob("*"):
            if p.is_file():
                out.append(str(p.relative_to(repo)))
    return sorted(out), set(untracked)


def skip_reason(rel: str, path: Path):
    parts = Path(rel).parts
    if any(p in SKIP_DIRS for p in parts):
        return "build/vendor dir"
    name = path.name
    if name in SKIP_NAMES:
        return "lockfile/generated"
    ext = path.suffix.lower()
    if name.endswith(".min.js") or name.endswith(".min.css"):
        return "minified vendor"
    if ext in BINARY_EXT:
        return "binary"
    if name.startswith(".env"):
        return None
    if ext not in TEXT_EXT:
        return f"ext {ext}"
    try:
        size = path.stat().st_size
    except OSError:
        return "unreadable"
    if ext == ".svg" and size > 4000:
        return "large svg"
    if size > MAX_FILE_BYTES:
        return f"too large ({size // 1024}KB)"
    return None


def redact_env(text: str):
    out = []
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            out.append(line)
            continue
        key, _, val = s.partition("=")
        key = key.replace("export ", "").strip()
        if key in SAFE_ENV_KEYS or key.startswith("NEXT_PUBLIC_"):
            out.append(key + "=" + DB_URL_PW.sub(r"\1***@", val))
        elif "URL" in key and "://" in val:
            out.append(key + "=" + DB_URL_PW.sub(r"\1***@", val))
        else:
            out.append(f"{key}=<redacted len={len(val.strip())}>")
    return "\n".join(out)


def redact_code(text: str):
    text = DB_URL_PW.sub(r"\1***@", text)
    return INLINE_SECRET.sub(lambda m: m.group(1) + "<redacted>" + m.group(3), text)


def compact(text: str, ext: str):
    lines = []
    for raw in text.splitlines():
        line = raw.rstrip()
        if not line.strip():
            continue
        if ext in {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css", ".scss", ".html", ".svg"}:
            line = line.lstrip()
        elif ext == ".py":
            stripped = line.lstrip(" ")
            n = len(line) - len(stripped)
            line = " " * (n // 4) + " " * (n % 4) + stripped
        lines.append(line)
    return "\n".join(lines)


ROUTE_RE = re.compile(r"@(\w+)\.(get|post|put|patch|delete)\(\s*[\"']([^\"']*)[\"']")
PREFIX_RE = re.compile(r"(\w+)\s*=\s*APIRouter\(([^)]*)\)", re.S)
PREFIX_ARG = re.compile(r"prefix\s*=\s*[\"']([^\"']*)[\"']")
TABLE_RE = re.compile(r"class\s+(\w+)\([^)]*\):\s*\n(?:[^\n]*\n){0,6}?\s*__tablename__\s*=\s*[\"'](\w+)[\"']")
BIND_RE = re.compile(r"__bind_key__|bind_key|ApexBase|AccountsBase|apex_engine|accounts_engine|get_apex_db|get_accounts_db|get_db\b", re.I)
PYDANTIC_RE = re.compile(r"^class\s+(\w+)\((?:BaseModel|[A-Z]\w*(?:Base|Schema|In|Out|Create|Update|Response))\)", re.M)
DEF_RE = re.compile(r"^(?:async\s+)?def\s+(\w+)", re.M)
DOC_RE = re.compile(r'^\s*(?:#![^\n]*\n)?\s*(?:"""|\'\'\')\s*([^\n]*)')
API_CALL_RE = re.compile(r"(/api/v1/[A-Za-z0-9_\-/{}$.:\[\]]*)")
ENV_USE_RE = re.compile(r"process\.env\.([A-Z0-9_]+)")
SETTINGS_USE_RE = re.compile(r"settings\.([A-Z][A-Z0-9_]+)")


def next_route(rel: str):
    p = Path(rel)
    parts = list(p.parts)
    if "app" not in parts or p.stem not in {"page", "route", "layout"}:
        return None
    idx = parts.index("app")
    segs = [s for s in parts[idx + 1:-1] if not (s.startswith("(") and s.endswith(")"))]
    return ("/" + "/".join(segs)) if segs else "/"


def summarize_py(text, rel):
    info = {}
    m = DOC_RE.match(text)
    if m and m.group(1).strip():
        info["doc"] = m.group(1).strip().rstrip("\"'").strip()[:160]
    prefixes = {}
    for var, args in PREFIX_RE.findall(text):
        pm = PREFIX_ARG.search(args)
        prefixes[var] = pm.group(1) if pm else ""
    routes = []
    for var, verb, path in ROUTE_RE.findall(text):
        routes.append((verb.upper(), prefixes.get(var, "") + path, var))
    if routes:
        info["routes"] = routes
    tables = TABLE_RE.findall(text)
    if tables:
        info["tables"] = [f"{c}->{t}" for c, t in tables]
    schemas = PYDANTIC_RE.findall(text)
    if schemas and not tables:
        info["schemas"] = schemas[:30]
    defs = [d for d in DEF_RE.findall(text) if not d.startswith("_")]
    if defs:
        info["defs"] = defs[:30]
    binds = sorted(set(b.lower() for b in BIND_RE.findall(text)))
    if binds:
        info["db"] = binds
    st = sorted(set(SETTINGS_USE_RE.findall(text)))
    if st:
        info["settings"] = st[:20]
    return info


def summarize_js(text, rel):
    info = {}
    head = text[:200]
    if '"use client"' in head or "'use client'" in head:
        info["kind"] = "client"
    elif rel.endswith((".jsx", ".tsx")) and "/app/" in "/" + rel:
        info["kind"] = "server"
    r = next_route(rel)
    if r:
        info["route"] = r
    m = re.search(r"export\s+default\s+(?:async\s+)?function\s+(\w+)", text)
    if m:
        info["default"] = m.group(1)
    calls = sorted(set(API_CALL_RE.findall(text)))
    if calls:
        info["api_calls"] = calls[:40]
    envs = sorted(set(ENV_USE_RE.findall(text)))
    if envs:
        info["env"] = envs
    for flag in ("revalidate", "dynamic"):
        fm = re.search(rf"export\s+const\s+{flag}\s*=\s*([^;\n]+)", text)
        if fm:
            info[flag] = fm.group(1).strip()
    named = re.findall(r"export\s+(?:async\s+)?(?:function|const)\s+(\w+)", text)
    if named:
        info["exports"] = named[:25]
    return info


def summary_lines(info):
    out = []
    for k in ("doc", "kind", "route", "default", "revalidate", "dynamic"):
        if k in info:
            out.append(f"{k}: {info[k]}")
    if "routes" in info:
        out.append("routes: " + "; ".join(f"{v} {p}" for v, p, _ in info["routes"]))
    for k in ("tables", "schemas", "db", "api_calls", "env", "settings", "exports", "defs"):
        if k in info:
            out.append(f"{k}: " + ", ".join(info[k]))
    return out


def norm_path(p: str):
    p = p.split("?")[0]
    p = re.sub(r"\$\{[^}]*\}", "{}", p)
    p = re.sub(r"\{[^}]*\}", "{}", p)
    p = re.sub(r"\[[^\]]*\]", "{}", p)
    p = p.rstrip("/.")
    p = re.sub(r"^/api/v1", "", p)
    return p or "/"


def path_match(front: str, back: str):
    f, b = norm_path(front).split("/"), norm_path(back).split("/")
    if len(b) > len(f):
        return False
    f = f[len(f) - len(b):]
    return all(x == y or x == "{}" or y == "{}" for x, y in zip(f, b))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--out", default=str(Path.home() / "psf-kb"))
    ap.add_argument("--max-kb", type=int, default=300)
    ap.add_argument("--full", action="store_true", help="keep original whitespace")
    args = ap.parse_args()

    repo = Path(args.repo).resolve()
    missing = [a for a in APPS if not (repo / a).is_dir()]
    if missing:
        sys.exit(f"Run from the repo root. Missing: {', '.join(missing)} under {repo}")
    out_dir = Path(args.out).expanduser()
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("PSF-KB-0*.txt"):
        old.unlink()

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    head = sh(["git", "log", "-1", "--format=%h %s (%ci)"], repo)
    branch = sh(["git", "rev-parse", "--abbrev-ref", "HEAD"], repo)
    status = sh(["git", "status", "--short"], repo)

    backend_routes, front_calls = [], defaultdict(set)
    index_rows, skipped = [], []
    app_blocks = {}

    for app in APPS:
        files, untracked = list_files(repo, app)
        blocks = []
        for rel in files:
            path = repo / rel
            if not path.is_file():
                continue
            why = skip_reason(rel, path)
            if why:
                skipped.append(f"{rel}  [{why}]")
                continue
            try:
                raw = path.read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                skipped.append(f"{rel}  [not utf-8]")
                continue
            ext = path.suffix.lower()
            is_env = path.name.startswith(".env")
            body = redact_env(raw) if is_env else redact_code(raw)
            info = {}
            if ext == ".py":
                info = summarize_py(raw, rel)
                for verb, p, _ in info.get("routes", []):
                    backend_routes.append((verb, p, rel))
            elif ext in {".js", ".jsx", ".ts", ".tsx", ".mjs"}:
                info = summarize_js(raw, rel)
                for c in info.get("api_calls", []):
                    front_calls[c].add(rel)
            if not args.full and not is_env:
                body = compact(body, ext)
            flag = " UNCOMMITTED" if rel in untracked else ""
            lines = raw.count("\n") + 1
            hdr = [f"### FILE: {rel} | {len(raw.encode()) // 1024 + 1}KB | {lines} lines{flag}"]
            hdr += [f"# {s}" for s in summary_lines(info)]
            blocks.append("\n".join(hdr) + "\n" + body + "\n### END " + rel + "\n")
            short = info.get("doc") or info.get("route") or ""
            index_rows.append(f"{rel:<70} {lines:>5}L{flag} {short}")
        app_blocks[app] = blocks

    limit = args.max_kb * 1024
    written = []
    for n, app in enumerate(APPS, start=1):
        parts, cur = [], ""
        for b in app_blocks[app]:
            if cur and len(cur.encode()) + len(b.encode()) > limit:
                parts.append(cur)
                cur = ""
            cur += b
        if cur:
            parts.append(cur)
        for i, content in enumerate(parts, start=1):
            name = f"PSF-KB-0{n}-{app}-part{i}of{len(parts)}.txt"
            preface = (
                f"PSF KB SOURCE EXPORT | app={app} | part {i}/{len(parts)} | exported {now}\n"
                f"git: {branch} @ {head}\n"
                "Format: '### FILE: <repo path>' header, '# key: value' auto-summary, compacted code, '### END'.\n"
                "Compaction: blank lines removed; JS/CSS indentation stripped; Python indent = 1 space per level.\n"
                "Secrets redacted. Not runnable as-is; the repo is the source of truth.\n\n"
            )
            (out_dir / name).write_text(preface + content, encoding="utf-8")
            written.append((name, len((preface + content).encode())))

    idx = [f"PSF KB INDEX | exported {now}", f"repo: {repo}", f"git: {branch} @ {head}", ""]
    idx.append("== UNCOMMITTED CHANGES (git status --short) ==")
    idx.append(status or "(clean)")
    idx.append("")
    idx.append("== TOOLCHAIN (local) ==")
    for cmd in (["node", "-v"], ["pnpm", "-v"], ["python3", "-V"]):
        idx.append(f"{' '.join(cmd)}: {sh(cmd, repo) or 'n/a'}")
    idx.append("")
    for app in ("web", "web-apex"):
        pj = repo / app / "package.json"
        if pj.is_file():
            try:
                d = json.loads(pj.read_text())
                idx.append(f"== {app}/package.json ==")
                idx.append(f"packageManager: {d.get('packageManager', '-')} | scripts: {json.dumps(d.get('scripts', {}))}")
                idx.append("deps: " + ", ".join(f"{k}@{v}" for k, v in sorted(d.get("dependencies", {}).items())))
                idx.append("dev: " + ", ".join(f"{k}@{v}" for k, v in sorted(d.get("devDependencies", {}).items())))
                idx.append("")
            except json.JSONDecodeError:
                idx.append(f"== {app}/package.json == (invalid JSON)\n")
    req = repo / "api" / "requirements.txt"
    if req.is_file():
        idx.append("== api/requirements.txt ==")
        idx.append(", ".join(l.strip() for l in req.read_text().splitlines() if l.strip() and not l.startswith("#")))
        idx.append("")

    idx.append("== BACKEND ROUTES (router prefix + path; outer include_router prefix not added) ==")
    for verb, p, rel in sorted(backend_routes, key=lambda r: (r[1], r[0])):
        idx.append(f"{verb:<6} {p:<60} {rel}")
    idx.append("")
    idx.append("== FRONTEND -> API CALLS (with match against backend routes) ==")
    unmatched = []
    for call in sorted(front_calls):
        hits = [f"{v} {p}" for v, p, _ in backend_routes if path_match(call, p)]
        users = ", ".join(sorted(front_calls[call]))
        if hits:
            idx.append(f"OK   {call}  <- {users}")
        else:
            unmatched.append(call)
            idx.append(f"??   {call}  <- {users}")
    idx.append("")
    idx.append(f"Heuristic: {len(unmatched)} frontend call(s) with no matching backend route. Check these first:")
    idx += [f"  - {u}" for u in unmatched] or ["  (none)"]
    idx.append("")
    idx.append("== FILES INCLUDED ==")
    idx += index_rows
    idx.append("")
    idx.append("== FILES SKIPPED ==")
    idx += skipped or ["(none)"]
    idx.append("")
    idx.append("== OUTPUT PARTS ==")
    idx += [f"{n}  {s // 1024}KB" for n, s in written]
    (out_dir / "PSF-KB-00-INDEX.txt").write_text("\n".join(idx) + "\n", encoding="utf-8")

    print(f"Wrote to {out_dir}:")
    print(f"  PSF-KB-00-INDEX.txt")
    for n, s in written:
        print(f"  {n}  ({s // 1024}KB)")
    print(f"Included {len(index_rows)} files, skipped {len(skipped)}. Unmatched API calls: {len(unmatched)}")


if __name__ == "__main__":
    main()
