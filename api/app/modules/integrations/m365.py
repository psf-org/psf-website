"""Microsoft 365 connector: share work reports to a Teams channel (Workflows incoming webhook) or by Outlook mail
(Graph sendMail, application permission Mail.Send). Off until the values are set in .env."""

from html import escape

import httpx
from fastapi import HTTPException

from app.core.config import settings

GRAPH = "https://graph.microsoft.com/v1.0"
TIMEOUT = httpx.Timeout(15.0)
_transport: httpx.AsyncBaseTransport | None = None


def _secret() -> str:
    s = settings.M365_CLIENT_SECRET
    return s.get_secret_value() if s else ""


def status() -> dict:
    graph = bool(settings.M365_TENANT_ID and settings.M365_CLIENT_ID and _secret())
    return {"teams": bool(settings.M365_TEAMS_WEBHOOK_URL), "email": graph, "connected": graph or bool(settings.M365_TEAMS_WEBHOOK_URL)}


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=TIMEOUT, transport=_transport)


def report_html(r: dict) -> str:
    parts = [f"<h2>{escape(r['title'])}</h2>",
             f"<p><b>{escape(r['author'] or '')}</b> · {escape(r['position'] or '')} · {escape(r['department'] or '')}<br>"
             f"{r['period_start']} to {r['period_end']}</p>"]
    c = r["content"]
    if c.get("summary"):
        parts.append(f"<p>{escape(c['summary'])}</p>")
    for s in c.get("sections", []):
        if not s["items"] and not s.get("note"):
            continue
        parts.append(f"<h3>{escape(s['title'])}</h3>")
        if s.get("note"):
            parts.append(f"<p>{escape(s['note'])}</p>")
        if s["items"]:
            parts.append("<ul>" + "".join(
                f"<li>{escape(i['date'])}: <b>{escape(i['title'])}</b>{(' — ' + escape(i['outcome'])) if i.get('outcome') else ''}</li>"
                for i in s["items"]) + "</ul>")
    if r.get("content_sha256"):
        parts.append(f"<p style='color:#64748b;font-size:12px'>Fingerprint (SHA-256): {r['content_sha256']}</p>")
    return "".join(parts)


def _teams_card(r: dict) -> dict:
    facts = [{"title": "Author", "value": r["author"] or ""}, {"title": "Department", "value": r["department"] or ""},
             {"title": "Period", "value": f"{r['period_start']} to {r['period_end']}"},
             {"title": "Activities", "value": str(r["content"].get("stats", {}).get("entries", 0))}]
    body = [{"type": "TextBlock", "size": "Large", "weight": "Bolder", "text": r["title"], "wrap": True},
            {"type": "FactSet", "facts": facts}]
    for s in r["content"].get("sections", []):
        if s["items"]:
            body.append({"type": "TextBlock", "weight": "Bolder", "text": s["title"], "spacing": "Medium"})
            body.append({"type": "TextBlock", "wrap": True, "text": "\n".join(f"- {i['title']}" for i in s["items"][:15])})
    return {"type": "message", "attachments": [{"contentType": "application/vnd.microsoft.card.adaptive", "content": {
        "$schema": "http://adaptivecards.io/schemas/adaptive-card.json", "type": "AdaptiveCard", "version": "1.4", "body": body}}]}


async def _token(client: httpx.AsyncClient) -> str:
    res = await client.post(f"https://login.microsoftonline.com/{settings.M365_TENANT_ID}/oauth2/v2.0/token", data={
        "grant_type": "client_credentials", "client_id": settings.M365_CLIENT_ID, "client_secret": _secret(),
        "scope": "https://graph.microsoft.com/.default"})
    if res.status_code != 200:
        raise HTTPException(status_code=502, detail="Microsoft 365 refused the sign-in. Check the app registration.")
    return res.json()["access_token"]


async def share_report(r: dict, *, channel: str, to: list[str], sender_email: str) -> str:
    st = status()
    if channel == "teams":
        if not st["teams"]:
            raise HTTPException(status_code=409, detail="Microsoft Teams is not connected yet")
        async with _client() as c:
            res = await c.post(settings.M365_TEAMS_WEBHOOK_URL, json=_teams_card(r))
        if res.status_code not in (200, 202):
            raise HTTPException(status_code=502, detail="Teams did not accept the report")
        return "teams"
    if not st["email"]:
        raise HTTPException(status_code=409, detail="Microsoft 365 mail is not connected yet")
    recipients = [a.strip() for a in to if "@" in a] or [sender_email]
    sender = settings.M365_SENDER or sender_email
    msg = {"message": {"subject": r["title"], "body": {"contentType": "HTML", "content": report_html(r)},
                       "toRecipients": [{"emailAddress": {"address": a}} for a in recipients]}, "saveToSentItems": True}
    async with _client() as c:
        token = await _token(c)
        res = await c.post(f"{GRAPH}/users/{sender}/sendMail", json=msg, headers={"Authorization": f"Bearer {token}"})
    if res.status_code != 202:
        raise HTTPException(status_code=502, detail="Outlook did not send the report")
    return "email:" + ",".join(recipients)
