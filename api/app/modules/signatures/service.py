"""Digital signatures for PSF documents.

Ed25519 key per signer. The private key is encrypted with AES-256-GCM under a key derived (scrypt) from the signer's PIN
and a server pepper, so neither a database copy nor the server alone can sign. Every signature covers a canonical JSON
payload that includes the document's SHA-256; rows are append-only. `provider` keeps room for an external PKI
(national certificate authority, Microsoft or Google signing) without changing the signature records."""

import base64
import hashlib
import hmac
import json
import secrets
from datetime import datetime, timedelta, timezone

from cryptography.exceptions import InvalidSignature, InvalidTag
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
from fastapi import HTTPException
from sqlalchemy import BigInteger, DateTime, SmallInteger, String, Text, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column

from app.core.config import settings
from app.db.base import Base

MAX_FAILS, LOCK = 5, timedelta(minutes=15)
b64 = lambda b: base64.b64encode(b).decode()  # noqa: E731
unb64 = base64.b64decode


class SigningKey(Base):
    __tablename__ = "signing_keys"
    key_id: Mapped[str] = mapped_column(String(26), primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger)
    algorithm: Mapped[str] = mapped_column(String(20), default="Ed25519")
    public_key: Mapped[str] = mapped_column(Text)
    encrypted_private_key: Mapped[str] = mapped_column(Text)
    kdf_salt: Mapped[str] = mapped_column(Text)
    fingerprint: Mapped[str] = mapped_column(String(64))
    provider: Mapped[str] = mapped_column(String(20), default="psf-local")
    failed_attempts: Mapped[int] = mapped_column(SmallInteger, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_reason: Mapped[str | None] = mapped_column(Text)


class DocumentSignature(Base):
    __tablename__ = "document_signatures"
    signature_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    document_type: Mapped[str] = mapped_column(String(30))
    document_id: Mapped[int] = mapped_column(BigInteger)
    document_sha256: Mapped[str] = mapped_column(String(64))
    purpose: Mapped[str] = mapped_column(String(12))
    signer_user_id: Mapped[int] = mapped_column(BigInteger)
    signer_name: Mapped[str] = mapped_column(String(300))
    signer_title: Mapped[str | None] = mapped_column(String(200))
    key_id: Mapped[str] = mapped_column(String(26))
    signed_payload: Mapped[str] = mapped_column(Text)
    signature: Mapped[str] = mapped_column(Text)
    verify_token: Mapped[str] = mapped_column(String(40))
    ip_address: Mapped[str | None] = mapped_column(String(64))
    signed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _pepper() -> bytes:
    pepper = settings.SIGNING_PEPPER.get_secret_value() if settings.SIGNING_PEPPER else ""
    if pepper:
        return pepper.encode()
    if settings.APP_ENV == "production":
        raise HTTPException(status_code=503, detail="Digital signatures are not configured on this server (SIGNING_PEPPER)")
    return hmac.new(settings.SECRET_KEY.encode(), b"psf-signing-pepper-v1", hashlib.sha256).digest()


def _kek(pin: str, salt: bytes) -> bytes:
    return Scrypt(salt=salt, length=32, n=2**15, r=8, p=1).derive(pin.encode() + b"\x00" + _pepper())


def check_pin(pin: str) -> None:
    if len(pin) < 8 or len(pin) > 64 or pin.isdigit() and len(set(pin)) < 3:
        raise HTTPException(status_code=422, detail="Use a signing PIN of 8 to 64 characters that is not a simple repeat")


async def active_key(db: AsyncSession, user_id: int) -> SigningKey | None:
    return (await db.execute(select(SigningKey).where(SigningKey.user_id == user_id, SigningKey.revoked_at.is_(None)))).scalar_one_or_none()


async def create_key(db: AsyncSession, user_id: int, pin: str) -> SigningKey:
    check_pin(pin)
    old = await active_key(db, user_id)
    if old:
        old.revoked_at, old.revoked_reason = _now(), "replaced"
        await db.flush()
    priv = Ed25519PrivateKey.generate()
    raw = priv.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw, serialization.NoEncryption())
    pub = priv.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    salt, nonce = secrets.token_bytes(16), secrets.token_bytes(12)
    sealed = nonce + AESGCM(_kek(pin, salt)).encrypt(nonce, raw, f"psf-key:{user_id}".encode())
    key = SigningKey(key_id="k" + secrets.token_hex(12)[:25], user_id=user_id, public_key=b64(pub), encrypted_private_key=b64(sealed),
                     kdf_salt=b64(salt), fingerprint=hashlib.sha256(pub).hexdigest(), failed_attempts=0)
    db.add(key)
    await db.commit()
    await db.refresh(key)
    return key


async def revoke_key(db: AsyncSession, user_id: int, reason: str) -> None:
    key = await active_key(db, user_id)
    if key is None:
        raise HTTPException(status_code=404, detail="No active signing key")
    key.revoked_at, key.revoked_reason = _now(), reason
    await db.commit()


async def _unlock(db: AsyncSession, key: SigningKey, pin: str) -> Ed25519PrivateKey:
    if key.locked_until and key.locked_until > _now():
        raise HTTPException(status_code=423, detail="Too many wrong PINs. Signing is locked for 15 minutes.")
    sealed = unb64(key.encrypted_private_key)
    try:
        raw = AESGCM(_kek(pin, unb64(key.kdf_salt))).decrypt(sealed[:12], sealed[12:], f"psf-key:{key.user_id}".encode())
    except InvalidTag:
        key.failed_attempts += 1
        if key.failed_attempts >= MAX_FAILS:
            key.locked_until, key.failed_attempts = _now() + LOCK, 0
        await db.commit()
        raise HTTPException(status_code=403, detail="Wrong signing PIN")
    if key.failed_attempts:
        key.failed_attempts = 0
    return Ed25519PrivateKey.from_private_bytes(raw)


def canonical(payload: dict) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


async def sign(db: AsyncSession, *, user_id: int, signer_name: str, signer_title: str | None, document_type: str,
               document_id: int, document_sha256: str, purpose: str, pin: str, ip: str | None) -> DocumentSignature:
    key = await active_key(db, user_id)
    if key is None:
        raise HTTPException(status_code=409, detail="Create your signing key first (My profile → Digital signature)")
    priv = await _unlock(db, key, pin)
    signed_at = _now().replace(microsecond=0)
    payload = canonical({"v": 1, "alg": "Ed25519", "doc_type": document_type, "doc_id": document_id, "sha256": document_sha256,
                         "purpose": purpose, "signer_id": user_id, "signer": signer_name, "title": signer_title or "",
                         "key_id": key.key_id, "signed_at": signed_at.isoformat()})
    sig = DocumentSignature(document_type=document_type, document_id=document_id, document_sha256=document_sha256, purpose=purpose,
                            signer_user_id=user_id, signer_name=signer_name, signer_title=signer_title, key_id=key.key_id,
                            signed_payload=payload, signature=b64(priv.sign(payload.encode())),
                            verify_token=secrets.token_urlsafe(18), ip_address=ip, signed_at=signed_at)
    db.add(sig)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="You already signed this version of the document")
    await db.refresh(sig)
    return sig


async def verify(db: AsyncSession, sig: DocumentSignature, current_sha256: str | None) -> dict:
    key = await db.get(SigningKey, sig.key_id)
    try:
        Ed25519PublicKey.from_public_bytes(unb64(key.public_key)).verify(unb64(sig.signature), sig.signed_payload.encode())
        intact = json.loads(sig.signed_payload).get("sha256") == sig.document_sha256
    except (InvalidSignature, ValueError, AttributeError):
        intact = False
    return {"signature_valid": intact, "document_unchanged": current_sha256 is not None and current_sha256 == sig.document_sha256,
            "key_fingerprint": key.fingerprint if key else None, "key_revoked": bool(key and key.revoked_at and key.revoked_at < sig.signed_at)}


def public_view(sig: DocumentSignature) -> dict:
    return {"signature_id": sig.signature_id, "purpose": sig.purpose, "signer_name": sig.signer_name, "signer_title": sig.signer_title,
            "signed_at": sig.signed_at, "document_sha256": sig.document_sha256, "verify_token": sig.verify_token}
