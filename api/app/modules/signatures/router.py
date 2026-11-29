import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.engines import get_accounts_db
from app.models.people import WorkReport
from app.modules.rbac import CurrentUser
from app.modules.signatures import service as sv

me = APIRouter(prefix="/me/signing-key", tags=["signatures"])
public = APIRouter(prefix="/public/signatures", tags=["signatures-public"])


class PinIn(BaseModel):
    pin: str = Field(min_length=8, max_length=64)


class RevokeIn(BaseModel):
    reason: str = Field("lost or forgotten PIN", min_length=3, max_length=200)


def _key_out(k: sv.SigningKey | None) -> dict:
    if k is None:
        return {"exists": False}
    return {"exists": True, "key_id": k.key_id, "algorithm": k.algorithm, "fingerprint": k.fingerprint, "provider": k.provider,
            "created_at": k.created_at, "locked": bool(k.locked_until and k.locked_until > sv._now())}


@me.get("")
async def my_key(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    return _key_out(await sv.active_key(db, user.user_id))


@me.post("", status_code=201)
async def create_my_key(body: PinIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    return _key_out(await sv.create_key(db, user.user_id, body.pin))


@me.post("/revoke")
async def revoke_my_key(body: RevokeIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    await sv.revoke_key(db, user.user_id, body.reason)
    return {"ok": True}


async def current_hash(db: AsyncSession, document_type: str, document_id: int) -> str | None:
    if document_type == "work_report":
        from app.modules.work.router import content_hash

        r = await db.get(WorkReport, document_id)
        return content_hash(r) if r else None
    return None


@public.get("/{token}")
async def verify_signature(token: str, db: AsyncSession = Depends(get_accounts_db)):
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,40}", token):
        raise HTTPException(status_code=404, detail="Signature not found")
    sig = (await db.execute(select(sv.DocumentSignature).where(sv.DocumentSignature.verify_token == token))).scalar_one_or_none()
    if sig is None:
        raise HTTPException(status_code=404, detail="Signature not found")
    check = await sv.verify(db, sig, await current_hash(db, sig.document_type, sig.document_id))
    title = None
    if sig.document_type == "work_report":
        r = await db.get(WorkReport, sig.document_id)
        title = r.title if r else None
    return {**sv.public_view(sig), **check, "document_type": sig.document_type, "document_title": title}
