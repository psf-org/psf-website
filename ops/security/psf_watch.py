#!/usr/bin/env python3
"""psf-watch: security watch for the PSF server (GUIDE-024). Python standard library only, runs as root.

    sudo psf-watch check          run all checks now (the timer does this every 5 minutes, quietly)
    sudo psf-watch status         one screen: services, logins, bans, ports, disk, certificates, last alerts
    sudo psf-watch report [24h]   everything that happened in the period (default 24h)
    sudo psf-watch baseline       accept the current state as normal (after YOU changed users, keys, ports, configs)
    sudo psf-watch test-alert     send a test SMS to the alert phones
    sudo psf-watch notify <text>  send <text> to the alert phones (used by "psf")

What it watches (each finding is logged to /var/log/psf-watch.log; HIGH ones are also sent by SMS):
  HIGH  hidden programs (~/.cache/.xxx/run, /tmp, /dev/shm), processes running from deleted files or temp folders,
        miner-like process names, a new user / sudo right / SSH key, a changed sshd/sudoers/passwd/nginx/systemd file,
        a new open port, a crontab that appears, a successful SSH login from an unknown address
  WARN  many failed SSH logins, fail2ban bans, CPU load or disk high, certificate ending in < 14 days, failed services
Alerts go by SMS through InTouch (the same account as the website) to ALERT_PHONES in /etc/psf-watch.env; the same
finding is not repeated for 6 hours. A daily summary is sent at 07:30.
GUIDE-029 SMS rules: the InTouch username/password come ONLY from the website's api/.env (exactly as written); after
one refusal nothing is retried (shared flag /var/lib/psfapp/.psf-sms-paused.json, "sudo psf sms resume"); the request
goes out as psfapp; and the network guard (chain PSF_SMS) lets only psfapp reach InTouch, logging anyone else.
"""
import hashlib
import json
import os
import pwd
import re
import socket
import subprocess
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path

STATE = Path("/var/lib/psf-watch")
LOG = Path("/var/log/psf-watch.log")
ENV = Path("/etc/psf-watch.env")
WATCHED_FILES = ["/etc/passwd", "/etc/group", "/etc/shadow", "/etc/sudoers", "/etc/ssh/sshd_config",
                 "/etc/crontab", "/etc/hosts", "/etc/ld.so.preload", "/etc/profile", "/etc/bash.bashrc"]
WATCHED_DIRS = ["/etc/sudoers.d", "/etc/ssh/sshd_config.d", "/etc/nginx", "/etc/systemd/system", "/etc/cron.d",
                "/etc/cron.daily", "/etc/cron.hourly", "/etc/profile.d", "/etc/ufw", "/etc/fail2ban/jail.d"]
MINER_NAMES = re.compile(r"^(xmrig|kdevtmpfsi|kinsing|kworkerds|xmr|minerd|cpuminer|watchbog|sysupdate|networkservice)$|^\.")
REPEAT_HOURS = 6


API_ENV = Path("/opt/apps/psf-site/api/.env")
SMS_PAUSE = Path("/var/lib/psfapp/.psf-sms-paused.json")     # shared with the website (app/modules/notify/intouch_guard)
SMS_USER = "psfapp"                                         # the only account allowed to reach InTouch (sms_guard)
SMS_KEYS = ("INTOUCH_SMS_USERNAME", "INTOUCH_SMS_PASSWORD")


def _read_env(path: Path) -> dict:
    out = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
    return out


def env() -> dict:
    """ALERT_PHONES from /etc/psf-watch.env. InTouch settings: ONLY from the website's api/.env (sms_creds)."""
    out = {k: v for k, v in _read_env(ENV).items() if not k.startswith("INTOUCH_")}
    api = _read_env(API_ENV)
    for k in ("INTOUCH_SMS_SENDER", "INTOUCH_SMS_API_URL"):
        if api.get(k):
            out[k] = api[k]
    return out


def sms_creds() -> tuple[str, str]:
    """GUIDE-029, same rules as the website: the two lines of api/.env exactly as written (one pair of outer quotes
    removed), each written once, no space around. Raises ValueError with the reason (never the password)."""
    vals = {k: [] for k in SMS_KEYS}
    try:
        text = API_ENV.read_text()
    except OSError:
        raise ValueError(f"cannot read {API_ENV}")
    for line in text.splitlines():
        if "=" not in line or line.lstrip().startswith("#"):
            continue
        k, v = line.split("=", 1)
        k = k.strip().removeprefix("export ").strip()
        if k in vals:
            v = v.rstrip("\r")
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            vals[k].append(v)
    for k in SMS_KEYS:
        if not vals[k] or not vals[k][-1]:
            raise ValueError(f"{k} missing in api/.env")
        if len(vals[k]) > 1:
            raise ValueError(f"{k} written {len(vals[k])} times in api/.env")
        if vals[k][0] != vals[k][0].strip():
            raise ValueError(f"{k} in api/.env has a space around it")
    return vals["INTOUCH_SMS_USERNAME"][0], vals["INTOUCH_SMS_PASSWORD"][0]


def sms_fp(user: str, pw: str) -> str:
    return hashlib.sha256(f"{user}\0{pw}".encode()).hexdigest()[:12]


def sms_paused() -> dict | None:
    try:
        return json.loads(SMS_PAUSE.read_text())
    except (OSError, ValueError):
        return None


def sh(cmd: str) -> str:
    try:
        return subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=60).stdout
    except subprocess.TimeoutExpired:
        return ""


def log(level: str, msg: str) -> None:
    line = f"{datetime.now():%Y-%m-%d %H:%M:%S} {level:5} {msg}"
    with LOG.open("a") as f:
        f.write(line + "\n")
    if sys.stdout.isatty():
        print(line)


def load(name: str, default):
    p = STATE / name
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return default


def save(name: str, data) -> None:
    STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
    (STATE / name).write_text(json.dumps(data, indent=1, sort_keys=True))


# GUIDE-031: fail2ban bans/unbans an address by adding/removing a "deny from <ip>" rule in /etc/ufw/user*.rules
# (banaction = ufw): that is normal, several times a day, and was the most frequent false alarm. Those lines are left
# out of the fingerprint; any other change to the firewall (a port opened, SSH rule changed) still alerts.
_F2B_LINE = re.compile(r"^(### tuple ### deny any any \S+ any \S+ in\b.*|-A ufw6?-user-input -s \S+ -j (DROP|REJECT)\b.*)$")


def sha(path: Path) -> str:
    try:
        data = path.read_bytes()
        if path.name in ("user.rules", "user6.rules") and str(path).startswith("/etc/ufw"):
            data = b"\n".join(ln for ln in data.splitlines() if not _F2B_LINE.match(ln.decode("utf-8", "replace")))
        return hashlib.sha256(data).hexdigest()[:20]
    except OSError:
        return "unreadable"


# ---------------------------------------------------------------- facts
def facts() -> dict:
    files = {}
    for f in WATCHED_FILES:
        if Path(f).exists():
            files[f] = sha(Path(f))
    for d in WATCHED_DIRS:
        for p in sorted(Path(d).rglob("*")) if Path(d).exists() else []:
            if p.is_file() and not p.name.endswith((".log", ".pid")):
                files[str(p)] = sha(p)
    for app_env in Path("/opt/apps").glob("*/api/.env"):
        files[str(app_env)] = sha(app_env)
    users = sorted(f"{u.pw_name}:{u.pw_uid}:{u.pw_shell}" for u in pwd.getpwall() if u.pw_uid >= 1000 or u.pw_uid == 0)
    keys = {}
    for u in pwd.getpwall():
        ak = Path(u.pw_dir) / ".ssh/authorized_keys"
        if ak.exists():
            keys[u.pw_name] = sha(ak)
    # GUIDE-031: only ports other machines can reach. Programs listening on 127.0.0.1 / ::1 (e.g. the AI model's
    # worker, which takes a new random port each time it loads) are invisible from outside: no alert for those.
    ports = sorted({f"{m.group(1)}:{m.group(2)}" for m in re.finditer(r"^(tcp|udp)\s+\S+\s+\d+\s+\d+\s+(\S+)", sh("ss -Htuln"), re.M)
                    if not re.match(r"^(127\.|\[::1\]|::1|\[::ffff:127\.)", m.group(2))})
    crons = {}
    for u in pwd.getpwall():
        c = sh(f"crontab -l -u {u.pw_name} 2>/dev/null").strip()
        if c:
            crons[u.pw_name] = hashlib.sha256(c.encode()).hexdigest()[:20]
    return {"files": files, "users": users, "keys": keys, "ports": ports, "crons": crons}


def diff(old: dict, new: dict) -> list[str]:
    out = []
    for f in sorted(set(old.get("files", {})) | set(new["files"])):
        a, b = old.get("files", {}).get(f), new["files"].get(f)
        if a != b:
            out.append(f"file {'added' if a is None else 'removed' if b is None else 'changed'}: {f}")
    for k, label in (("users", "user"), ("ports", "open port")):
        for x in sorted(set(new[k]) - set(old.get(k, []))):
            out.append(f"new {label}: {x}")
        for x in sorted(set(old.get(k, [])) - set(new[k])):
            out.append(f"{label} gone: {x}")
    for k, label in (("keys", "SSH keys of"), ("crons", "crontab of")):
        for u in sorted(set(old.get(k, {})) | set(new[k])):
            if old.get(k, {}).get(u) != new[k].get(u):
                out.append(f"{label} {u} {'appeared' if u not in old.get(k, {}) else 'changed'}")
    return out


# ---------------------------------------------------------------- checks
def hidden_programs() -> list[str]:
    import glob
    found = []
    for pat in ("/home/*/.cache/.*", "/root/.cache/.*", "/tmp/.*", "/var/tmp/.*", "/dev/shm/*", "/dev/shm/.*"):
        for p in map(Path, glob.glob(pat)):
            try:
                items = [q for q in p.rglob("*") if q.is_file()] if p.is_dir() else [p]
                found += [str(q) for q in items if os.access(q, os.X_OK) and q.stat().st_size > 0]
            except OSError:
                pass
    for rc in glob.glob("/home/*/.bashrc") + glob.glob("/home/*/.profile") + ["/root/.bashrc", "/root/.profile"]:
        try:
            if re.search(r"\.cache/\.[0-9a-f]{6,}|curl[^\n|]*\|\s*(ba)?sh|wget[^\n|]*\|\s*(ba)?sh", Path(rc).read_text()):
                found.append(f"start-up file runs a hidden/downloaded program: {rc}")
        except OSError:
            pass
    return sorted(set(found))[:20]


def bad_processes() -> list[str]:
    out = []
    for pid in filter(str.isdigit, os.listdir("/proc")):
        try:
            exe = os.readlink(f"/proc/{pid}/exe")
            comm = Path(f"/proc/{pid}/comm").read_text().strip()
            uid = os.stat(f"/proc/{pid}").st_uid
            try:
                user = pwd.getpwuid(uid).pw_name
            except KeyError:
                user = str(uid)
        except OSError:
            continue
        reason = None
        if exe.endswith(" (deleted)") and not exe.startswith(("/usr/", "/lib")):
            reason = "running from a deleted file"
        elif exe.startswith(("/tmp/", "/var/tmp/", "/dev/shm/")) or "/.cache/." in exe:
            reason = "running from a temporary/hidden folder"
        elif MINER_NAMES.search(comm) or (comm == "redis-server" and user != "redis"):
            reason = "miner-like name"
        if reason:
            out.append(f"pid {pid} {comm} ({user}) {exe}: {reason}")
    return out[:15]


def ssh_logins(since_min: int) -> tuple[list[str], int, list[str]]:
    j = sh(f"journalctl -u ssh -u sshd --since '-{since_min} min' --no-pager -o short-iso")
    ok = re.findall(r"Accepted (\w+) for (\S+) from (\S+)", j)
    failed = len(re.findall(r"Failed password|Invalid user|authentication failure", j))
    known = set(load("known_ips.json", []))
    new = [f"{u} from {ip} ({m})" for m, u, ip in ok if ip not in known]
    for _, _, ip in ok:
        known.add(ip)
    save("known_ips.json", sorted(known))
    return [f"{u}@{ip}" for _, u, ip in ok], failed, new


def health() -> list[tuple[str, str]]:
    out = []
    load1 = os.getloadavg()[0]
    cpus = os.cpu_count() or 1
    if load1 > cpus * 1.5:
        top = sh("ps -eo pcpu,user,comm --sort=-pcpu | head -4 | tail -3").strip().replace("\n", "; ")
        out.append(("WARN", f"load {load1:.1f} on {cpus} CPUs (top: {top})"))
    for line in sh("df -P / /var /srv 2>/dev/null").splitlines()[1:]:
        p = line.split()
        if len(p) >= 6 and int(p[4].rstrip("%")) >= 85:
            out.append(("WARN", f"disk {p[5]} {p[4]} full"))
    failed = sh("systemctl --failed --no-legend --plain").strip()
    if failed:
        out.append(("WARN", "failed services: " + ", ".join(line.split()[0] for line in failed.splitlines())))
    for cert in Path("/etc/letsencrypt/live").glob("*/fullchain.pem"):
        end = sh(f"openssl x509 -in {cert} -noout -enddate").strip().split("=", 1)[-1]
        try:
            days = (datetime.strptime(end, "%b %d %H:%M:%S %Y %Z") - datetime.utcnow()).days
            if days < 14:
                out.append(("WARN", f"certificate {cert.parent.name} ends in {days} days"))
        except ValueError:
            pass
    paid = Path("/etc/ssl/managed/aos/psf.org.rw/fullchain.pem")   # Step 16: the paid AOS certificate, renew in time
    if paid.exists() and Path("/etc/psf/ssl-mode").exists() and Path("/etc/psf/ssl-mode").read_text().strip() == "paid":
        end = sh(f"openssl x509 -in {paid} -noout -enddate").strip().split("=", 1)[-1]
        try:
            days = (datetime.strptime(end, "%b %d %H:%M:%S %Y %Z") - datetime.utcnow()).days
            if days < 45:
                out.append(("WARN", f"paid AOS certificate ends in {days} days: ask AOS to renew (sudo psf ssl csr)"))
        except ValueError:
            pass
    bans = sh("fail2ban-client banned 2>/dev/null").strip()
    if bans and bans not in ("[]", "[{}]"):
        out.append(("INFO", f"fail2ban banned: {bans[:300]}"))
    return out


# ---------------------------------------------------------------- alerts
_POST = r"""
import json, sys, urllib.request, urllib.error
from base64 import b64encode
a = json.loads(sys.stdin.read())
req = urllib.request.Request(a["url"], data=a["data"].encode(), headers={"Accept-Charset": "UTF-8",
      "Authorization": "Basic " + b64encode((a["u"] + ":" + a["p"]).encode()).decode()})
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        print(json.dumps({"status": r.status, "body": r.read(2000).decode("utf-8", "replace")}))
except urllib.error.HTTPError as e:
    print(json.dumps({"status": e.code, "body": e.read(400).decode("utf-8", "replace")}))
except Exception as e:
    print(json.dumps({"status": 0, "body": type(e).__name__ + ": " + str(e)[:150]}))
"""


def send_sms(text: str) -> str:
    """GUIDE-029: one password (api/.env, exactly), never a retry after a refusal, and the request goes out as the
    website's own account (psfapp), the only one the network guard lets reach InTouch."""
    e = env()
    phones = [p.strip() for p in e.get("ALERT_PHONES", "").split(",") if p.strip()]
    if not phones:
        return "SMS not configured (ALERT_PHONES in /etc/psf-watch.env)"
    try:
        user, pw = sms_creds()
    except ValueError as ex:
        return f"SMS not sent: {ex}"
    fp = sms_fp(user, pw)
    p = sms_paused()
    if p and p.get("fp") == fp:
        return "SMS paused: InTouch refused this username/password earlier; not retried (sudo psf sms status)"
    data = urllib.parse.urlencode({
        "recipients": ",".join(phones), "message": text[:459], "sender": e.get("INTOUCH_SMS_SENDER", "PSF"),
        "dlrurl": "http://www.dlrurl.rw/deliversms/", "type": "unicode", "msg_type": "unicode", "concat": "1",
        "is_unicode": "1"})
    url = e.get("INTOUCH_SMS_API_URL", "https://www.intouchsms.co.rw/api/sendsms/.json")
    try:
        out = subprocess.run(["setpriv", f"--reuid={SMS_USER}", f"--regid={SMS_USER}", "--clear-groups",
                              sys.executable, "-I", "-c", _POST],
                             input=json.dumps({"url": url, "data": data, "u": user, "p": pw}),
                             capture_output=True, text=True, timeout=45)
        res = json.loads(out.stdout or "{}")
    except (subprocess.SubprocessError, OSError, ValueError) as ex:
        return f"SMS error: {type(ex).__name__}"
    status, body = int(res.get("status") or 0), str(res.get("body") or "")
    auth = status == 401 or (status == 403 and re.search(r"block|invalid|password|credential|authenticat", body, re.I))
    if auth:
        why = f"HTTP {status}" + (": account blocked" if re.search(r"block", body, re.I) else "")
        try:
            SMS_PAUSE.write_text(json.dumps({"fp": fp, "at": time.time(), "why": why, "by": "psf-watch"}))
            pw_ent = pwd.getpwnam(SMS_USER)
            os.chown(SMS_PAUSE, pw_ent.pw_uid, pw_ent.pw_gid)
        except (OSError, KeyError):
            pass
        return f"SMS refused ({why}): paused, not retried. Fix api/.env or, after InTouch unblocks: sudo psf sms resume"
    if status == 403:
        return "SMS error: HTTP 403 (InTouch refuses this server: ask InTouch to allow its public address)"
    try:
        ok = json.loads(body).get("success") is True
    except ValueError:
        ok = False
    return "sent" if ok else f"SMS error: HTTP {status} {body[:150]}"


# ---------------------------------------------------------------- GUIDE-029: SMS network guard
# Only the website's account (psfapp) may open a connection to InTouch. Anything else on this server (an old app, a
# forgotten script, someone's test with an old password) is refused before it reaches InTouch, logged with its user,
# and reported as a HIGH finding. Off switch: touch /etc/psf/sms-guard.off (then: sudo psf-watch check).
GUARD_OFF = Path("/etc/psf/sms-guard.off")
GUARD_CHAIN = "PSF_SMS"
GUARD_HOSTS = ("www.intouchsms.co.rw", "intouchsms.co.rw")


def _ips(host: str, family) -> set[str]:
    try:
        return {a[4][0] for a in socket.getaddrinfo(host, 443, family, socket.SOCK_STREAM)}
    except OSError:
        return set()


def sms_guard(apply: bool = True) -> list[str]:
    """Keeps the PSF_SMS chain right (after a reboot, a DNS change, a ufw reload). Returns findings."""
    found = []
    hosts = set(GUARD_HOSTS)
    url_host = urllib.parse.urlparse(env().get("INTOUCH_SMS_API_URL", "")).hostname
    if url_host:
        hosts.add(url_host)
    for tool, family in (("iptables", socket.AF_INET), ("ip6tables", socket.AF_INET6)):
        if not sh(f"command -v {tool}").strip():
            continue
        if GUARD_OFF.exists():
            if sh(f"{tool} -S {GUARD_CHAIN} 2>/dev/null").strip():
                sh(f"{tool} -D OUTPUT -j {GUARD_CHAIN} 2>/dev/null; {tool} -F {GUARD_CHAIN}; {tool} -X {GUARD_CHAIN}")
            continue
        ips = sorted(set().union(*(_ips(h, family) for h in hosts)))
        if not ips:
            continue
        try:
            uid = pwd.getpwnam(SMS_USER).pw_uid
        except KeyError:
            return ["sms guard: user psfapp missing"]
        want = [f"-A {GUARD_CHAIN} -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN"]   # only NEW connections checked
        for ip in ips:
            want += [f"-A {GUARD_CHAIN} -d {ip}/{32 if family == socket.AF_INET else 128} -p tcp -m owner --uid-owner {uid} -j RETURN",
                     (f"-A {GUARD_CHAIN} -d {ip}/{32 if family == socket.AF_INET else 128} -p tcp -m conntrack "
                      f"--ctstate NEW -j LOG --log-prefix \"PSF-SMS-BLOCKED \" --log-uid"),
                     f"-A {GUARD_CHAIN} -d {ip}/{32 if family == socket.AF_INET else 128} -p tcp -j REJECT --reject-with tcp-reset"]
        have = [ln for ln in sh(f"{tool} -S {GUARD_CHAIN} 2>/dev/null").splitlines() if ln.startswith("-A ")]
        jump = sh(f"{tool} -C OUTPUT -j {GUARD_CHAIN} 2>&1; echo rc=$?").strip().endswith("rc=0")
        have_ips = {m.group(1) for h in have for m in [re.search(r"-d (\S+?)(?:/\d+)? ", h)] if m}
        ok = (jump and len(have) == len(want) and have_ips == set(ips)
              and sum(f"--uid-owner {uid} " in h for h in have) == len(ips) and sum("REJECT" in h for h in have) == len(ips)
              and "ESTABLISHED" in (have[0] if have else ""))
        if ok:
            continue
        if apply:
            sh(f"{tool} -N {GUARD_CHAIN} 2>/dev/null; {tool} -F {GUARD_CHAIN}")
            for w in want:
                sh(f"{tool} {w}")
            if not jump:
                sh(f"{tool} -I OUTPUT 1 -j {GUARD_CHAIN}")
            log("INFO", f"sms guard: {tool} rules set for InTouch {', '.join(ips)} (only {SMS_USER} may connect)")
    # who was refused since the last run
    last = load("sms-guard-seen.json", {"since": time.time() - 600})
    since = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(last["since"]))
    now = time.time()
    lines = sh(f"journalctl -k --since '{since}' --no-pager -q -g PSF-SMS-BLOCKED 2>/dev/null").splitlines()
    save("sms-guard-seen.json", {"since": now})
    who = {}
    for ln in lines:
        m = re.search(r"UID=(\d+)", ln)
        if m:
            u = int(m.group(1))
            try:
                name = pwd.getpwuid(u).pw_name
            except KeyError:
                name = f"uid {u}"
            who[name] = who.get(name, 0) + 1
    for name, n in who.items():
        found.append(f"blocked {n} connection(s) to InTouch from user '{name}': something on this server tries SMS "
                     f"outside the website (old app or script with another password?)")
    return found


def alert(items: list[str]) -> None:
    if not items:
        return
    sent = load("sent.json", {})
    now = time.time()
    fresh = [i for i in items if now - sent.get(hashlib.sha1(i.encode()).hexdigest(), 0) > REPEAT_HOURS * 3600]
    if not fresh:
        return
    for i in fresh:
        sent[hashlib.sha1(i.encode()).hexdigest()] = now
    save("sent.json", {k: v for k, v in sent.items() if now - v < 7 * 86400})
    host = socket.gethostname()
    msg = f"PSF {host} SECURITY: " + " | ".join(fresh)
    log("SMS", f"{send_sms(msg)}: {msg[:300]}")


# ---------------------------------------------------------------- commands
def cmd_check(quiet=False) -> int:
    high, warn = [], []
    for h in hidden_programs():
        high.append(f"hidden program {h}")
    for p in bad_processes():
        high.append(p)
    base = load("baseline.json", None)
    now = facts()
    if base is None:
        save("baseline.json", now)
        log("INFO", "baseline created (first run)")
    else:
        for d in diff(base, now):
            (high if not d.startswith(("file changed: /etc/nginx", "file added: /etc/letsencrypt")) else warn).append(d)
    try:   # GUIDE-031: file history for "sudo psf changes" / "sudo psf rollback"
        subprocess.run(["/usr/local/sbin/psf-track", "snapshot", "--quiet"], timeout=120, capture_output=True)
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        high.extend(sms_guard())
    except Exception as ex:  # noqa: BLE001 - the guard must never stop the other checks
        log("WARN", f"sms guard: {type(ex).__name__}: {ex}")
    logins, failed, new_ips = ssh_logins(6)
    for n in new_ips:
        high.append(f"SSH login {n} (address never seen before)")
    if failed >= 20:
        warn.append(f"{failed} failed SSH logins in 6 minutes")
    for level, text in health():
        (warn if level == "WARN" else []).append(text)
        if level == "INFO":
            log("INFO", text)
    for h in high:
        log("HIGH", h)
    for w in warn:
        log("WARN", w)
    alert(high)
    if not quiet and not high and not warn:
        log("OK", "all checks passed")
    return 1 if high else 0


def cmd_baseline() -> None:
    save("baseline.json", facts())
    log("INFO", "baseline accepted by an administrator")
    print("Current users, keys, ports, crontabs and config files accepted as normal.")


def cmd_report(period: str = "24h") -> None:
    hours = int(period.rstrip("hd")) * (24 if period.endswith("d") else 1)
    since = datetime.now() - timedelta(hours=hours)
    lines = []
    if LOG.exists():
        for line in LOG.read_text().splitlines():
            try:
                if datetime.strptime(line[:19], "%Y-%m-%d %H:%M:%S") >= since:
                    lines.append(line)
            except ValueError:
                pass
    j = sh(f"journalctl -u ssh -u sshd --since '-{hours} hours' --no-pager")
    ok = re.findall(r"Accepted \w+ for (\S+) from (\S+)", j)
    print(f"== psf-watch report, last {period} ({socket.gethostname()})")
    print(f"SSH logins: {len(ok)}  " + ", ".join(sorted({f'{u}@{ip}' for u, ip in ok}))[:500])
    print(f"Failed SSH attempts: {len(re.findall(r'Failed password|Invalid user', j))}")
    print("fail2ban:", sh("fail2ban-client status 2>/dev/null | tail -1").strip() or "not running")
    print(f"Findings ({len(lines)}):")
    for line in lines[-80:]:
        print("  " + line)


def cmd_status() -> None:
    print(f"== {socket.gethostname()}  {datetime.now():%Y-%m-%d %H:%M}  up {sh('uptime -p').strip()}")
    for s in ("nginx", "postgresql", "ssh", "fail2ban", "ufw", "auditd", "psf-api", "psf-web", "psf-accounts", "ollama"):
        st = sh(f"systemctl is-active {s} 2>/dev/null").strip() or "?"
        print(f"  {s:<14} {st}")
    print("Open ports:", ", ".join(facts()["ports"]))
    print("Load:", " ".join(f"{x:.2f}" for x in os.getloadavg()), "| Disk /:", sh("df -h / | tail -1").split()[4])
    print("Last logins:\n" + "\n".join("  " + x for x in sh("last -n 5 -w | head -5").splitlines()))
    print("Hidden programs:", ", ".join(hidden_programs()) or "none")
    print("Suspicious processes:", "; ".join(bad_processes()) or "none")
    for level, text in health():
        print(f"{level}: {text}")
    print("Recent findings:")
    print("\n".join("  " + x for x in (LOG.read_text().splitlines()[-10:] if LOG.exists() else [])) or "  none")


def paid_ssl_reminder() -> str:
    """Step 16: after go-live (sudo psf golive) the paid AOS certificate must be installed: say so every day until it is.
    /etc/psf/ssl-mode is written by "psf ssl ..." (free = Let's Encrypt, paid = AOS)."""
    golive, mode = Path("/etc/psf/golive"), Path("/etc/psf/ssl-mode")
    if not golive.exists() or (mode.exists() and mode.read_text().strip() == "paid"):
        return ""
    try:
        days = (datetime.now() - datetime.fromisoformat(golive.read_text().strip()[:10])).days
    except ValueError:
        days = 0
    step = ("make the CSR and send it to AOS" if not Path("/etc/ssl/managed/aos/pending/psf.org.rw.csr").exists()
            else "CSR sent: install the files AOS returns")
    return f"PAID SSL not installed yet ({days} days after go-live): {step}. Run: sudo psf ssl"


def uploader_activity() -> str:
    out = sh("ausearch -k psf_uploader -ts today -i 2>/dev/null | grep -c 'type=EXECVE'").strip()
    grants = sh("ls /etc/psf/grants 2>/dev/null").split()
    return (f", uploader ran {out} commands" if out and out != "0" else "") + (f", ACTIVE grants: {' '.join(grants)}" if grants else "")


def cmd_daily() -> None:
    j = sh("journalctl -u ssh -u sshd --since '-24 hours' --no-pager")
    highs = [x for x in (LOG.read_text().splitlines() if LOG.exists() else []) if " HIGH " in x
             and x[:10] == datetime.now().strftime("%Y-%m-%d")]
    msg = (f"PSF {socket.gethostname()} daily: {len(re.findall('Accepted', j))} SSH logins, "
           f"{len(re.findall('Failed password|Invalid user', j))} failed, {len(highs)} security findings, "
           f"load {os.getloadavg()[0]:.1f}, disk {sh('df -h / | tail -1').split()[4]}{uploader_activity()}. Details: sudo psf-watch report")
    rem = paid_ssl_reminder()
    if rem:
        msg += " | " + rem
    weekly = Path("/srv/psf/backups/server/weekly")    # GUIDE-026U: old weekly backups wait for the super admin
    if weekly.is_dir():
        sets = {p.name.rsplit("-", 2)[-2] + p.name.rsplit("-", 2)[-1][:6] for p in weekly.glob("psf_accounts-*.sql.gz")}
        if len(sets) > 5:
            msg += f" | {len(sets)} weekly backups: delete old ones in Dashboard > System > Backups"
    log("SMS", f"{send_sms(msg)}: {msg}")


def main() -> int:
    if os.geteuid() != 0:
        print("run with sudo")
        return 2
    LOG.touch(mode=0o600, exist_ok=True)
    a = sys.argv[1:] or ["status"]
    if a[0] == "check":
        return cmd_check(quiet="--quiet" in a)
    if a[0] == "baseline":
        cmd_baseline()
    elif a[0] == "report":
        cmd_report(a[1] if len(a) > 1 else "24h")
    elif a[0] == "status":
        cmd_status()
    elif a[0] == "daily":
        cmd_daily()
    elif a[0] == "notify":          # Step 16: used by "psf" (certificate switch, temporary access granted / ended)
        text_ = " ".join(a[1:]).strip()
        print(send_sms(f"PSF {socket.gethostname()}: {text_}") if text_ else "usage: psf-watch notify <text>")
    elif a[0] == "test-alert":
        print(send_sms(f"PSF {socket.gethostname()}: psf-watch test alert. If you read this, alerts work."))
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
