"""GUIDE-024: visitors ask for a staff member's e-mail instead of reading it on the page.

The request lands in the Inbox (Messages → Inbox, subject "[E-mail request] …"). Staff decide, from the reason given,
whether to share the address or answer from the Secretariat. Nothing about the person is revealed by this endpoint.
"""
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip
from app.db.engines import get_apex_db
from app.db.session import get_db
from app.services.inbox import submit_message
from app.services.leadership import SECRETARIAT_EMAIL, get_public_person

router = APIRouter(prefix="/public/leadership-contact", tags=["public-leadership"])
_HITS: dict[str, deque] = defaultdict(deque)
LIMIT, WINDOW = 3, 3600


class EmailRequestIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str | None = Field(None, max_length=30)
    organization: str | None = Field(None, max_length=160)
    reason: str = Field(min_length=15, max_length=1500)
    website: str | None = Field(None, max_length=200)      # honeypot: people leave it empty


def _too_many(ip: str) -> bool:
    now, q = time.monotonic(), _HITS[ip]
    while q and now - q[0] > WINDOW:
        q.popleft()
    if len(q) >= LIMIT:
        return True
    q.append(now)
    return False


@router.post("/{username}", status_code=201)
async def request_email(username: str, body: EmailRequestIn, request: Request, db: AsyncSession = Depends(get_db),
                        apex_db: AsyncSession = Depends(get_apex_db)):
    person = await get_public_person(db, username)
    if person is None or not person.get("allow_email_request", True):
        raise HTTPException(status_code=404, detail="Profile not found")
    ip = get_client_ip(request) or "unknown"
    if body.website:                                        # bot: pretend it worked
        return {"ok": True, "message": "Thank you. Your request was received."}
    if _too_many(ip):
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later or write to " + SECRETARIAT_EMAIL)
    await submit_message(
        apex_db, category="contact", name=body.name, email=str(body.email), phone=body.phone, organization=body.organization,
        subject=f"[E-mail request] {person['name']} ({person.get('title') or ''})"[:200],
        body=f"Asks for the e-mail of {person['name']} — {person.get('title') or ''}.\n\nReason given:\n{body.reason}",
        service_category=None, service_event_id=None, source_url=f"/leadership/{username}", ip=ip,
        user_agent=request.headers.get("user-agent"),
        extra_metadata={"kind": "staff_email_request", "username": username, "user_id": person["user_id"]},
    )
    return {"ok": True, "message": (
        "Thank you. Your request was sent to the PSF Secretariat. Depending on the reason you gave, the e-mail will be "
        "shared with you, or the Secretariat will answer you directly.")}
