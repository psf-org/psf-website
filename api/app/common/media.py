import hashlib
import io
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

ALLOWED_IMAGE_MIME = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_PDF_MIME = {"application/pdf"}
_FORMATS = {"JPEG", "PNG", "WEBP", "MPO"}
_KIND = re.compile(r"^[a-z0-9][a-z0-9_-]*(/[a-z0-9][a-z0-9_-]*)*$")
Image.MAX_IMAGE_PIXELS = 40_000_000


class MediaError(ValueError):
    pass


def upload_root() -> Path:
    return Path(settings.UPLOAD_ROOT).resolve()


def _target_dir(kind: str) -> Path:
    if not _KIND.match(kind):
        raise MediaError("Invalid storage location")
    root = upload_root()
    out = (root / kind).resolve()
    if root != out and root not in out.parents:
        raise MediaError("Invalid storage location")
    out.mkdir(parents=True, exist_ok=True)
    return out


def _atomic_write(directory: Path, name: str, data: bytes) -> None:
    fd, tmp = tempfile.mkstemp(dir=directory, prefix=".up-")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        os.chmod(tmp, 0o644)
        os.replace(tmp, directory / name)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


def save_image(file_bytes: bytes, *, kind: str, max_width: int = 1920, max_height: int = 1080,
               quality: int = 85, max_bytes: int | None = None) -> tuple[str, int, int, int]:
    limit = max_bytes or settings.UPLOAD_MAX_IMAGE_MB * 1024 * 1024
    if not file_bytes:
        raise MediaError("Empty file")
    if len(file_bytes) > limit:
        raise MediaError(f"File too large (max {limit // 1024 // 1024} MB)")
    try:
        with Image.open(io.BytesIO(file_bytes)) as probe:
            fmt = probe.format
            probe.verify()
        if fmt not in _FORMATS:
            raise MediaError("Only JPEG, PNG or WebP images are accepted")
        img = Image.open(io.BytesIO(file_bytes))
        img = ImageOps.exif_transpose(img)
    except MediaError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as e:
        raise MediaError(f"Invalid image: {type(e).__name__}") from None
    if img.mode in ("RGBA", "LA", "P"):
        rgba = img.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.split()[-1])
        img = bg
    elif img.mode != "RGB":
        img = img.convert("RGB")
    img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=quality, method=4)
    data = buf.getvalue()
    name = f"{hashlib.sha256(data).hexdigest()[:16]}.webp"
    _atomic_write(_target_dir(kind), name, data)
    return f"/uploads/{kind}/{name}", img.width, img.height, len(data)


def save_pdf(file_bytes: bytes, *, kind: str, max_bytes: int | None = None) -> tuple[str, int]:
    limit = max_bytes or settings.UPLOAD_MAX_PDF_MB * 1024 * 1024
    if len(file_bytes) > limit:
        raise MediaError(f"PDF too large (max {limit // 1024 // 1024} MB)")
    if not file_bytes.startswith(b"%PDF-"):
        raise MediaError("Not a valid PDF (missing %PDF header)")
    if b"%%EOF" not in file_bytes[-8192:]:
        raise MediaError("PDF looks incomplete (missing end marker)")
    name = f"{hashlib.sha256(file_bytes).hexdigest()[:16]}.pdf"
    _atomic_write(_target_dir(kind), name, file_bytes)
    return f"/uploads/{kind}/{name}", len(file_bytes)


PDF_SHRINK_FROM_MB = 4


def shrink_pdf(public_path: str, *, timeout: int = 240) -> int | None:
    """GUIDE-029: make a big PDF (scans, photos) lighter with Ghostscript (/ebook: 150 dpi pictures, text stays sharp).
    Runs AFTER the upload is saved, so the upload never waits for it. Keeps the original when Ghostscript is missing,
    fails, or saves less than 15 %. Returns the new size, or None when nothing changed."""
    gs = shutil.which("gs")
    if not gs or not public_path or not public_path.startswith("/uploads/"):
        return None
    root = upload_root()
    src = (root / public_path.removeprefix("/uploads/")).resolve()
    if root not in src.parents or not src.is_file() or src.stat().st_size < PDF_SHRINK_FROM_MB * 1024 * 1024:
        return None
    fd, tmp = tempfile.mkstemp(dir=src.parent, prefix=".shrink-", suffix=".pdf")
    os.close(fd)
    try:
        subprocess.run([gs, "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.5", "-dPDFSETTINGS=/ebook", "-dSAFER",
                        "-dNOPAUSE", "-dQUIET", "-dBATCH", "-dDetectDuplicateImages=true", f"-sOutputFile={tmp}", str(src)],
                       check=True, timeout=timeout, capture_output=True)
        new, old = os.path.getsize(tmp), src.stat().st_size
        with open(tmp, "rb") as f:
            ok = f.read(5) == b"%PDF-"
        if ok and 0 < new < old * 0.85:
            os.chmod(tmp, 0o644)
            os.replace(tmp, src)
            return new
        return None
    except (subprocess.SubprocessError, OSError):
        return None
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def save_avatar(file_bytes: bytes, user_id: int) -> tuple[str, int, int, int]:
    return save_image(file_bytes, kind=f"avatars/{int(user_id)}", max_width=512, max_height=512,
                      max_bytes=5 * 1024 * 1024)


def save_signature(file_bytes: bytes, *, kind: str = "cards/signatures") -> str:
    """A handwritten signature for printed cards: the paper/white background becomes transparent, the ink is kept,
    empty margins are cropped, and it is stored as PNG (max 900 x 300). Returns the /uploads/... path."""
    if not file_bytes or len(file_bytes) > 5 * 1024 * 1024:
        raise MediaError("Signature picture must be under 5 MB")
    try:
        with Image.open(io.BytesIO(file_bytes)) as probe:
            fmt = probe.format
            probe.verify()
        if fmt not in _FORMATS:
            raise MediaError("Only JPEG, PNG or WebP images are accepted")
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(file_bytes))).convert("RGBA")
    except MediaError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as e:
        raise MediaError(f"Invalid image: {type(e).__name__}") from None
    img.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            light = (r + g + b) / 3
            if light > 200:                      # paper → transparent, soft edge between 200 and 235
                px[x, y] = (r, g, b, 0 if light > 235 else int(a * (235 - light) / 35))
    box = img.getbbox()
    if not box:
        raise MediaError("No signature found in the picture (it looks empty)")
    img = img.crop(box)
    img.thumbnail((900, 300), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    data = buf.getvalue()
    name = f"{hashlib.sha256(data).hexdigest()[:16]}.png"
    _atomic_write(_target_dir(kind), name, data)
    return f"/uploads/{kind}/{name}"
