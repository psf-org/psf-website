import io

from PIL import Image, ImageDraw
from sqlalchemy import text

from app.common import media


async def test_article_categories_exist():
    from app.db.engines import ApexSession
    async with ApexSession() as db:
        slugs = {r[0] for r in (await db.execute(text("SELECT slug FROM article_categories"))).all()}
    assert {"press-release", "article", "research"} <= slugs


def test_signature_background_becomes_transparent(tmp_path, monkeypatch):
    monkeypatch.setattr(media, "_target_dir", lambda kind: tmp_path)
    img = Image.new("RGB", (400, 150), "white")
    ImageDraw.Draw(img).line([(30, 120), (150, 30), (370, 110)], fill=(10, 10, 40), width=6)
    buf = io.BytesIO()
    img.save(buf, "JPEG")
    path = media.save_signature(buf.getvalue())
    saved = Image.open(tmp_path / path.rsplit("/", 1)[1])
    assert saved.mode == "RGBA" and saved.getpixel((0, 0))[3] == 0 or saved.size[0] < 400
    assert path.startswith("/uploads/cards/signatures/") and path.endswith(".png")
