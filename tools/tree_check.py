"""Compare your working tree with the reference tree described in tools/tree-manifest.txt.

    python3 tools/tree_check.py            # from the repository root
    python3 tools/tree_check.py --fences   # only look for pasted ``` lines in source files

Prints MISSING (file not on disk), DIFFERENT (content differs; first differing line shown when possible)
and pasted Markdown fences (```), which break Python, JS and CSS builds. Exit code 1 when anything is wrong.
Whitespace at line ends, CRLF line endings and blank lines at the end of a file are ignored.
The arrow after a file names the step document that holds its full code.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "tools" / "tree-manifest.txt"
TEXT = {".py", ".js", ".jsx", ".mjs", ".cjs", ".css", ".sql", ".json", ".md", ".txt", ".conf", ".sh", ".toml", ".ini",
        ".yaml", ".yml", ".html", ".example", ".service", ".timer", ".svg", ".env", ""}
SOURCE = {".py", ".js", ".jsx", ".mjs", ".cjs", ".css", ".sql", ".json", ".conf", ".sh", ".toml", ".ini", ".html"}
SKIP = re.compile(r"(^|/)(node_modules|\.next|\.venv|__pycache__|\.git)(/|$)|pnpm-lock\.yaml$|tools/tree-manifest\.txt$")


def normalized(path: Path) -> bytes:
    data = path.read_bytes()
    if path.suffix.lower() not in TEXT:
        return data
    text = data.decode("utf-8", errors="replace").replace("\r\n", "\n").replace("\r", "\n")
    lines = [ln.rstrip() for ln in text.split("\n")]
    while lines and not lines[-1]:
        lines.pop()
    return ("\n".join(lines) + "\n").encode()


def digest(path: Path) -> str:
    return hashlib.sha256(normalized(path)).hexdigest()


def tracked() -> list[str]:
    out = subprocess.run(["git", "-C", str(ROOT), "ls-files"], capture_output=True, text=True, check=True).stdout
    return [p for p in out.splitlines() if not SKIP.search(p) and (ROOT / p).is_file()]


def fences(paths: list[str]) -> list[str]:
    bad = []
    for p in paths:
        f = ROOT / p
        if f.suffix.lower() in SOURCE and f.is_file():
            for n, line in enumerate(f.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                if line.lstrip().startswith("```"):
                    bad.append(f"{p}:{n}: {line.strip()[:40]}")
                    break
    return bad


def write_manifest() -> None:
    rows = [f"{digest(ROOT / p)}  {p}" for p in sorted(tracked())]
    MANIFEST.write_text("\n".join(rows) + "\n", encoding="utf-8")
    print(f"{len(rows)} files → {MANIFEST.relative_to(ROOT)}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fences", action="store_true", help="only scan for pasted ``` lines")
    ap.add_argument("--write", action="store_true", help=argparse.SUPPRESS)  # used to produce the reference manifest
    a = ap.parse_args()
    if a.write:
        write_manifest()
        return
    if a.fences:
        bad = fences(tracked())
        print("\n".join(bad) if bad else "No pasted ``` lines.")
        sys.exit(1 if bad else 0)
    if not MANIFEST.exists():
        sys.exit("tools/tree-manifest.txt is missing")
    expected = {}
    for line in MANIFEST.read_text(encoding="utf-8").splitlines():
        if line.strip():
            parts = line.split("  ")
            expected[parts[1]] = (parts[0], parts[2] if len(parts) > 2 else "")
    missing, different = [], []
    for p, (h, _) in sorted(expected.items()):
        f = ROOT / p
        if not f.is_file():
            missing.append(p)
        elif digest(f) != h:
            different.append(p)
    bad_fences = fences(sorted(set(expected) | set(tracked())))
    def where(p: str) -> str:
        src = expected[p][1]
        return f"   ← {src}" if src else ""

    for p in missing:
        print(f"MISSING    {p}{where(p)}")
    for p in different:
        print(f"DIFFERENT  {p}{where(p)}")
    for line in bad_fences:
        print(f"FENCE      {line}")
    ok = len(expected) - len(missing) - len(different)
    print(f"\n{ok}/{len(expected)} files match the reference. {len(missing)} missing, {len(different)} different, "
          f"{len(bad_fences)} with pasted ``` lines.")
    sys.exit(1 if (missing or different or bad_fences) else 0)


if __name__ == "__main__":
    main()
