"""
Generic file upload helper for non-image content (PDFs, documents).

For images, use services/images.py instead.
"""

import hashlib
from pathlib import Path

from app.core.config import settings


ALLOWED_PDF_MIME = {"application/pdf"}
MAX_PDF_BYTES = 25 * 1024 * 1024  # 25 MB


class FileException(Exception):
    pass


def save_pdf(
    file_bytes: bytes, *, kind: str, max_bytes: int = MAX_PDF_BYTES
) -> tuple[str, int]:
    """
    Save a PDF to /uploads/<kind>/<hash>.pdf after validating the magic header.
    Returns (public_path, file_size_bytes).
    """
    if len(file_bytes) > max_bytes:
        raise FileException(f"PDF too large (max {max_bytes // 1024 // 1024} MB)")

    # Real PDFs start with "%PDF-" — reject anything else even if MIME claims PDF
    if not file_bytes.startswith(b"%PDF-"):
        raise FileException("Not a valid PDF (missing %PDF header)")

    file_hash = hashlib.sha256(file_bytes).hexdigest()[:16]
    filename = f"{file_hash}.pdf"

    upload_root = Path(settings.UPLOAD_ROOT)
    output_dir = upload_root / kind
    output_dir.mkdir(parents=True, exist_ok=True)

    filepath = output_dir / filename
    with open(filepath, "wb") as f:
        f.write(file_bytes)

    public_path = f"/uploads/{kind}/{filename}"
    return public_path, len(file_bytes)
