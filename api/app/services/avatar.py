"""
Generalized image upload + processing.

Reusable across:
- Avatar uploads (square, 512x512)
- Article cover images (rectangular, 1920x1080 max)
- Article inline body images (medium, 1280x900 max)
- Banner images (16:9 hero, 2400x1350)
- Newsletter thumbnails (square cover, 600x600)
- Gallery items (large, 1920x1920 max bounding box)
- Partner logos (small, 400x400)

Every caller passes a `kind` (e.g. "avatars/3", "articles/12/cover") which is the
output sub-directory under settings.UPLOAD_ROOT. File is stored as
<kind>/<sha256-prefix>.webp and the returned path begins with "/uploads/" so it
goes directly into HTML/JSX img src attributes.
"""

import hashlib
import io
from pathlib import Path
from PIL import Image


from app.services.images import process_image, ALLOWED_MIME, ImageException
from app.core.config import settings

ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_BYTES_DEFAULT = 10 * 1024 * 1024  # 10 MB


class ImageException(Exception):
    pass


AvatarException = ImageException


def process_image(
    file_bytes: bytes,
    *,
    kind: str,
    max_width: int = 1920,
    max_height: int = 1080,
    quality: int = 85,
    max_bytes: int = MAX_BYTES_DEFAULT,
) -> tuple[str, int, int, int]:
    """
    Validate, resize, convert to WebP, save to /uploads/<kind>/<hash>.webp.

    Returns (public_path, width_px, height_px, file_size_bytes).
    `public_path` starts with "/uploads/..." and can be saved to a model field
    and served directly by FastAPI's StaticFiles mount.
    """
    if len(file_bytes) > max_bytes:
        raise ImageException(f"File too large (max {max_bytes // 1024 // 1024} MB)")

    try:
        img = Image.open(io.BytesIO(file_bytes))
        img.verify()
    except Exception as e:
        raise ImageException(f"Invalid image: {e}")

    img = Image.open(io.BytesIO(file_bytes))

    # Normalize mode — Pillow's WebP encoder needs RGB or RGBA
    if img.mode in ("RGBA", "P", "LA"):
        background = Image.new("RGB", img.size, (255, 255, 255))
        mask = img.split()[-1] if img.mode == "RGBA" else None
        background.paste(img, mask=mask)
        img = background
    elif img.mode != "RGB":
        img = img.convert("RGB")

    # Resize within bounds (preserves aspect ratio)
    img.thumbnail((max_width, max_height), Image.LANCZOS)

    out = io.BytesIO()
    img.save(out, format="WebP", quality=quality, method=4)
    out_bytes = out.getvalue()

    file_hash = hashlib.sha256(out_bytes).hexdigest()[:16]
    filename = f"{file_hash}.webp"

    upload_root = Path(settings.UPLOAD_ROOT)
    output_dir = upload_root / kind
    output_dir.mkdir(parents=True, exist_ok=True)

    filepath = output_dir / filename
    with open(filepath, "wb") as f:
        f.write(out_bytes)

    public_path = f"/uploads/{kind}/{filename}"
    return public_path, img.width, img.height, len(out_bytes)


"""
Thin wrapper around services/images.process_image for avatar uploads.
Kept as a separate module so existing call sites (api/v1/profile.py) don't
need to change their imports.
"""


def process_avatar(file_bytes: bytes, user_id: int):
    """Process an avatar image: 512x512 max, WebP, saved to /uploads/avatars/<user_id>/."""
    return process_image(
        file_bytes,
        kind=f"avatars/{user_id}",
        max_width=512,
        max_height=512,
        max_bytes=5 * 1024 * 1024,
    )
