"""Send ONE test SMS through exactly the code the dashboard uses, and print what InTouch answered.
   cd api && .venv/bin/python ../tools/sms_test.py 0784xxxxxx "Hello from PSF"
   cd api && .venv/bin/python ../tools/sms_test.py 0784xxxxxx "Hello" --dry     (shows the request, sends nothing)
   cd api && .venv/bin/python ../tools/sms_test.py 0784xxxxxx "Hello" --live    (sends through InTouch even when
                                                                                api/.env says SMS_PROVIDER=log)
Reads api/.env: INTOUCH_SMS_USERNAME / INTOUCH_SMS_PASSWORD (and SMS_PROVIDER=intouch, unless --live)."""
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))

from app.core.config import settings  # noqa: E402
from app.modules.notify.phone import normalize_many  # noqa: E402
from app.modules.notify.sms import intouch_payload, prepare_message, send_sms_raw, sms_segments  # noqa: E402


def main() -> int:
    args = [a for a in sys.argv[1:] if a not in ("--dry", "--live")]
    if "--live" in sys.argv:
        # GUIDE-024: one real SMS from the laptop without editing api/.env (the rest of the laptop stays in test mode)
        settings.SMS_PROVIDER = "intouch"
    if len(args) < 2:
        print(__doc__)
        return 2
    phone, message = args[0], " ".join(args[1:]).replace("\\n", "\n")
    valid, invalid = normalize_many([phone])
    text = prepare_message(message)
    print(f"provider     : {settings.SMS_PROVIDER}")
    print(f"credentials  : {'set' if settings.INTOUCH_SMS_USERNAME and settings.INTOUCH_SMS_PASSWORD else 'MISSING'}")
    print(f"sender       : {settings.INTOUCH_SMS_SENDER}")
    print(f"number       : {valid or invalid} {'OK' if valid else 'NOT A RWANDAN MOBILE'}")
    print(f"SMS parts    : {sms_segments(text)}")
    print("request      :", json.dumps(intouch_payload(valid, text, settings.INTOUCH_SMS_SENDER), ensure_ascii=False, indent=2))
    if "--dry" in sys.argv or not valid:
        return 0 if valid else 1
    if settings.SMS_PROVIDER != "intouch":
        print("\nSMS_PROVIDER is not 'intouch' in api/.env: nothing will leave this machine.")
    raw = asyncio.run(send_sms_raw(valid, text))
    print("answer       :", json.dumps(raw, ensure_ascii=False, indent=2, default=str))
    ok = raw.get("success") is True and raw.get("_provider") == "intouch"
    print("\nRESULT:", "accepted by InTouch (status Q = queued at the operator; it should arrive within a minute)" if ok
          else "NOT sent: see the answer above")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
