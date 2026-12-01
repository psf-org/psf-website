"""Office tools for staff (GUIDE-022). Basic on purpose; more tools can be added in this router.

POST /api/v1/tools/convert-pdf   Word, Excel, PowerPoint or OpenDocument file → PDF, converted on PSF's own server
with LibreOffice (nothing is sent to an outside service). The file is deleted right after conversion.
The server needs LibreOffice once:  sudo apt install -y libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui
"""

import asyncio
import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response

from app.core.logging import log
from app.modules.rbac import CurrentUser

router = APIRouter(prefix="/tools", tags=["tools"])
OFFICE = {".doc", ".docx", ".odt", ".rtf", ".txt", ".xls", ".xlsx", ".ods", ".csv", ".ppt", ".pptx", ".odp"}
MAX_BYTES = 25 * 1024 * 1024
_lock = asyncio.Semaphore(2)   # LibreOffice is heavy: at most two conversions at the same time


def converter() -> str | None:
    return shutil.which("soffice") or shutil.which("libreoffice")


@router.get("/convert-pdf")
async def convert_info(_: CurrentUser):
    return {"available": bool(converter()), "accepts": sorted(OFFICE), "max_mb": MAX_BYTES // 1048576}


@router.post("/convert-pdf")
async def convert_pdf(user: CurrentUser, file: UploadFile = File(...)):
    exe = converter()
    if not exe:
        raise HTTPException(status_code=503, detail="The PDF converter is not installed on this server yet (LibreOffice).")
    name = Path(file.filename or "document").name
    ext = Path(name).suffix.lower()
    if ext not in OFFICE:
        raise HTTPException(status_code=400, detail=f"Not an office file. Accepted: {', '.join(sorted(OFFICE))}")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File too large (25 MB at most)")
    async with _lock:
        with tempfile.TemporaryDirectory(prefix="psf-pdf-") as tmp:
            src = Path(tmp) / f"input{ext}"
            src.write_bytes(data)
            proc = await asyncio.create_subprocess_exec(
                exe, "--headless", "--norestore", f"-env:UserInstallation=file://{tmp}/profile",
                "--convert-to", "pdf", "--outdir", tmp, str(src),
                stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE)
            try:
                _, err = await asyncio.wait_for(proc.communicate(), timeout=120)
            except asyncio.TimeoutError:
                proc.kill()
                raise HTTPException(status_code=504, detail="The conversion took too long (over 2 minutes)") from None
            out = Path(tmp) / "input.pdf"
            if proc.returncode != 0 or not out.exists():
                log.warning("tools.convert_pdf.failed", rc=proc.returncode, err=(err or b"")[-300:].decode(errors="ignore"))
                raise HTTPException(status_code=422, detail="This file could not be converted (damaged or password-protected?)")
            pdf = out.read_bytes()
    log.info("tools.convert_pdf", user_id=user.user_id, ext=ext, size=len(data), pdf=len(pdf))
    stem = Path(name).stem.replace('"', "")[:80] or "document"
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{stem}.pdf"'})
