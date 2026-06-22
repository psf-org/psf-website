import hashlib
import io
from pathlib import Path
from PIL import Image

from app.core.config import settings


ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_BYTES = 5 * 1024 * 1024
MAX_DIM = 512


class AvatarException(Exception):
    pass


def process_avatar(file_bytes: bytes, user_id: int) -> tuple[str, int, int, int]:
    if len(file_bytes) > MAX_BYTES:
        raise AvatarException(f"File too large (max {MAX_BYTES // 1024 // 1024} MB)")

    try:
        img = Image.open(io.BytesIO(file_bytes))
        img.verify()
    except Exception as e:
        raise AvatarException(f"Invalid image: {e}")

    img = Image.open(io.BytesIO(file_bytes))
    if img.mode in ("RGBA", "P", "LA"):
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[-1] if img.mode == "RGBA" else None)
        img = background
    elif img.mode != "RGB":
        img = img.convert("RGB")

    img.thumbnail((MAX_DIM, MAX_DIM), Image.LANCZOS)

    out = io.BytesIO()
    img.save(out, format="WebP", quality=85, method=4)
    out_bytes = out.getvalue()

    file_hash = hashlib.sha256(out_bytes).hexdigest()[:16]
    filename = f"{file_hash}.webp"

    upload_root = Path(settings.UPLOAD_ROOT)
    user_dir = upload_root / "avatars" / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)

    filepath = user_dir / filename
    with open(filepath, "wb") as f:
        f.write(out_bytes)

    public_path = f"/uploads/avatars/{user_id}/{filename}"
    return public_path, img.width, img.height, len(out_bytes)
