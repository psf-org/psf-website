import asyncio
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr, make_msgid
from typing import Protocol

from app.core.config import settings
from app.core.logging import log


@dataclass
class EmailResult:
    ok: bool
    message_id: str | None = None
    error: str | None = None


class EmailProvider(Protocol):
    name: str

    async def deliver(self, msg: EmailMessage) -> None: ...


def build_message(
    to: str | list[str],
    subject: str,
    text: str,
    *,
    html: str | None = None,
    reply_to: str | None = None,
    headers: dict[str, str] | None = None,
) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = formataddr((settings.EMAIL_FROM_NAME, settings.EMAIL_FROM))
    msg["To"] = ", ".join([to] if isinstance(to, str) else to)
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid(domain=settings.EMAIL_FROM.split("@")[-1])
    if reply_to or settings.EMAIL_REPLY_TO:
        msg["Reply-To"] = reply_to or settings.EMAIL_REPLY_TO
    for k, v in (headers or {}).items():
        msg[k] = v
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    return msg


class SmtpProvider:
    name = "smtp"

    def _send(self, msg: EmailMessage) -> None:
        host, port, timeout = (
            settings.SMTP_HOST,
            settings.SMTP_PORT,
            settings.SMTP_TIMEOUT_SECONDS,
        )
        ctx = ssl.create_default_context()
        if settings.SMTP_SECURITY == "ssl":
            server = smtplib.SMTP_SSL(host, port, timeout=timeout, context=ctx)
        else:
            server = smtplib.SMTP(host, port, timeout=timeout)
        with server:
            if settings.SMTP_SECURITY == "starttls":
                server.starttls(context=ctx)
            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)

    async def deliver(self, msg: EmailMessage) -> None:
        await asyncio.to_thread(self._send, msg)


class LogProvider:
    name = "log"

    async def deliver(self, msg: EmailMessage) -> None:
        log.info("email.log_provider", to=msg["To"], subject=msg["Subject"])


class DisabledProvider:
    name = "disabled"

    async def deliver(self, msg: EmailMessage) -> None:
        raise RuntimeError("Email sending is disabled (EMAIL_PROVIDER=disabled)")


_override: EmailProvider | None = None


def get_email_provider() -> EmailProvider:
    if _override is not None:
        return _override
    return {"smtp": SmtpProvider, "log": LogProvider, "disabled": DisabledProvider}[
        settings.EMAIL_PROVIDER
    ]()


def set_email_provider(provider: EmailProvider | None) -> None:
    global _override
    _override = provider


async def send_email(
    to: str | list[str],
    subject: str,
    text: str,
    *,
    html: str | None = None,
    reply_to: str | None = None,
    headers: dict[str, str] | None = None,
) -> EmailResult:
    msg = build_message(
        to, subject, text, html=html, reply_to=reply_to, headers=headers
    )
    try:
        await get_email_provider().deliver(msg)
    except Exception as e:
        log.error(
            "email.send_failed",
            to=msg["To"],
            subject=subject,
            error=f"{type(e).__name__}: {e}",
        )
        return EmailResult(ok=False, error=f"{type(e).__name__}: {e}")
    return EmailResult(ok=True, message_id=msg["Message-ID"])
