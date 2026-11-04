import io
from pathlib import Path

import pytest
from PIL import Image

from app.common.media import MediaError, save_avatar, save_image, save_pdf
from app.services.images import ImageException, process_image


def _img(fmt="PNG", size=(800, 600), mode="RGBA"):
    buf = io.BytesIO()
    Image.new(mode, size, (20, 120, 60, 255) if mode == "RGBA" else (20, 120, 60)).save(
        buf, format=fmt
    )
    return buf.getvalue()


def test_png_becomes_webp_within_bounds():
    path, w, h, size = save_image(
        _img(), kind="articles/1/cover", max_width=400, max_height=400
    )
    assert path.startswith("/uploads/articles/1/cover/") and path.endswith(".webp")
    assert (w, h) == (400, 300) and size > 0
    assert Path("/tmp/psf-test-uploads/articles/1/cover", Path(path).name).exists()


def test_legacy_shim_and_avatar():
    path, w, h, _ = process_image(_img("JPEG", mode="RGB"), kind="banners")
    assert path.startswith("/uploads/banners/")
    assert save_avatar(_img(size=(2000, 2000)), 7)[1:3] == (512, 512)


@pytest.mark.parametrize(
    "data", [b"<svg xmlns='http://www.w3.org/2000/svg'/>", b"GIF89a....", b""]
)
def test_rejects_non_images(data):
    with pytest.raises(ImageException):
        save_image(data, kind="banners")


def test_rejects_gif_and_traversal():
    with pytest.raises(MediaError):
        save_image(_img("GIF", mode="RGB"), kind="banners")
    for bad in ("../etc", "a/../../b", "/abs", "Up/Case"):
        with pytest.raises(MediaError):
            save_image(_img(), kind=bad)


def test_rejects_oversize():
    with pytest.raises(MediaError):
        save_image(_img(), kind="banners", max_bytes=10)


def test_pdf_rules():
    ok = b"%PDF-1.7\n" + b"0" * 100 + b"\n%%EOF\n"
    path, size = save_pdf(ok, kind="newsletters/1/pdf")
    assert path.endswith(".pdf") and size == len(ok)
    with pytest.raises(MediaError):
        save_pdf(b"<html>", kind="newsletters/1/pdf")
    with pytest.raises(MediaError):
        save_pdf(b"%PDF-1.7 truncated", kind="newsletters/1/pdf")
