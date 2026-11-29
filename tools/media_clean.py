#!/usr/bin/env python3
"""Re-encode exported pictures and check PDFs before they go into the new uploads folder.

Images are opened with Pillow and saved again in the same format: hidden payloads and
EXIF data (GPS, camera) are dropped, orientation is applied. PDFs must start with %PDF;
ones that contain JavaScript or launch actions are held back for a manual look.

    python3 tools/media_clean.py <export-folder>/media <clean-folder>
"""
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

MAX_SIDE = 3000
SAVE = {
    "JPEG": dict(format="JPEG", quality=88, optimize=True, progressive=True),
    "PNG": dict(format="PNG", optimize=True),
    "WEBP": dict(format="WEBP", quality=85, method=6),
    "GIF": dict(format="GIF"),
}
PDF_RISK = (b"/JavaScript", b"/JS", b"/Launch", b"/EmbeddedFile", b"/OpenAction")


def clean_image(src: Path, dst: Path) -> str:
    with Image.open(src) as im:
        fmt = im.format
        if fmt not in SAVE:
            return f"HELD unsupported image format {fmt}"
        if fmt == "GIF" and getattr(im, "is_animated", False):
            frames = im.n_frames
            dst.parent.mkdir(parents=True, exist_ok=True)
            im.save(dst, save_all=True, format="GIF")
            return f"ok GIF animated {frames} frames"
        im = ImageOps.exif_transpose(im)
        if max(im.size) > MAX_SIDE:
            im.thumbnail((MAX_SIDE, MAX_SIDE))
        if fmt == "JPEG" and im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        dst.parent.mkdir(parents=True, exist_ok=True)
        im.save(dst, **SAVE[fmt])
        return f"ok {fmt} {im.size[0]}x{im.size[1]}"


def clean_pdf(src: Path, dst: Path) -> str:
    data = src.read_bytes()
    if not data.startswith(b"%PDF-"):
        return "HELD not a PDF"
    hits = sorted({k.decode() for k in PDF_RISK if k in data})
    if hits:
        return "HELD pdf contains " + ",".join(hits)
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)
    return "ok PDF"


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src_root, dst_root = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    if not src_root.is_dir():
        print(f"not a folder: {src_root}")
        return 2
    held, done = [], 0
    for src in sorted(p for p in src_root.rglob("*") if p.is_file()):
        rel = src.relative_to(src_root)
        dst = dst_root / rel
        try:
            if src.suffix.lower() == ".pdf":
                result = clean_pdf(src, dst)
            else:
                result = clean_image(src, dst)
        except Exception as exc:
            result = f"HELD unreadable ({type(exc).__name__})"
        print(f"{result:<40} {rel}")
        if result.startswith("HELD"):
            held.append(f"{rel}\t{result}")
        else:
            done += 1
    (dst_root / "_held.tsv").parent.mkdir(parents=True, exist_ok=True)
    (dst_root / "_held.tsv").write_text("\n".join(held) + ("\n" if held else ""))
    print(f"\n{done} files cleaned into {dst_root}, {len(held)} held (see {dst_root}/_held.tsv)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
