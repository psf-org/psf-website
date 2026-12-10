"""Answer engine, in this order:
  1. remote engine (AI_PROVIDER=remote + AI_ENGINE_URL), when configured;
  2. answers PSF staff approved for reuse (visitor questions answered in the dashboard);
  3. staff answers in the assistant's memory (Dashboard → AI assistant: per cluster or for all);
  4. built-in PSF facts (knowledge.py);
  5. a small AI model running on PSF's own server (AI_PROVIDER=ollama), which may only use 2-4 and site content;
  6. site content in memory (articles, events, clusters, newsletters) with links;
  7. the contact fallback.
Questions are normalised before matching: accents removed, common misspellings corrected against the assistant's
vocabulary (difflib, standard library), and synonyms added ("HQ", "headquarters", "located" → office/address), so
"Where is PSF HQ?", "Where is PSF located" and "main office of PSF" all reach the same answer. Nothing leaves the
server unless AI_PROVIDER=remote is chosen."""

import asyncio
import difflib
import re
import time
import unicodedata
from dataclasses import dataclass

import httpx
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import AiInquiry
from app.modules.assistant import memory
from app.modules.assistant.knowledge import ENTRIES, FALLBACK

STOP = set("""a an the is are was be to of for in on at and or how what where when who which can do does i my me we you your our
it this that with from about please tell want need get le la les de des du un une et ou est sont pour comment quoi ou quand qui
je mon ma vous votre nous avec sur dans par ese ni na mu ku kuri ya za wa cya ibi iki ndashaka nshaka gute he ryari""".split())
_transport: httpx.AsyncBaseTransport | None = None
# words that appear in almost every question about PSF: they never decide which answer fits
LOWINFO = {"psf", "rwanda", "rwandan", "federation", "private", "sector", "kigali", "please", "know", "like", "would", "could", "anyone"}
# synonyms (normalised words) → words the knowledge uses. Keep short; add a line when a real question was missed.
SYNONYMS = {
    "hq": ("office", "address", "location", "contact"), "headquarter": ("office", "address", "location", "contact"),
    "headquarters": ("office", "address", "location", "contact"), "located": ("location", "address", "office"),
    "situated": ("location", "address", "office"), "find": ("location", "address"), "reach": ("contact", "phone"),
    "siege": ("office", "address"), "icyicaro": ("office", "address"), "number": ("phone", "contact"),
    "whatsapp": ("phone", "contact"), "mobile": ("phone",), "cost": ("fee",), "price": ("fee",), "pay": ("fee",),
    "apply": ("join", "membership"), "become": ("join", "membership"), "subscribe": ("membership", "newsletter"),
    "exhibit": ("stand", "expo"), "booth": ("stand",), "fair": ("expo", "event"), "show": ("expo", "event"),
    "loan": ("financing",), "money": ("financing",), "tax": ("advocacy",), "complain": ("advocacy",),
    "boss": ("ceo",), "head": ("ceo", "leadership"), "chief": ("ceo",), "work": ("job",), "hiring": ("job", "vacancy"),
}


def _vocabulary() -> set[str]:
    v = set(SYNONYMS)
    for e in ENTRIES:
        for k in e.keywords:
            v.update(norm(k).split())
    for words in SYNONYMS.values():
        v.update(words)
    return {w for w in v if len(w) >= 3}


_VOCAB: set[str] | None = None


def understand(question: str) -> set[str]:
    """Tokens of the question, spelling-corrected, plus synonyms."""
    global _VOCAB
    if _VOCAB is None:
        _VOCAB = _vocabulary()
    out = set()
    for w in tokens(question):
        if len(w) >= 4 and w not in _VOCAB and not w.isdigit():
            # a typo keeps the first letter and about the same length ("memberhsip", "membr"); a different word
            # ("importe" vs "impot") does not, so it is not "corrected"
            near = [c for c in difflib.get_close_matches(w, _VOCAB, n=3, cutoff=0.8)
                    if c[0] == w[0] and abs(len(c) - len(w)) <= (1 if len(w) < 8 else 2)]
            if near:
                out.add(near[0])
        out.add(w)
    for w in list(out):
        out.update(SYNONYMS.get(w, ()))
    return out


def norm(text: str) -> str:
    t = unicodedata.normalize("NFKD", text.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9+\- ]+", " ", t)


def tokens(text: str) -> set[str]:
    out = set()
    for w in norm(text).split():
        if w in STOP or len(w) < 2:
            continue
        out.add(w[:-1] if len(w) > 4 and w.endswith("s") else w)
    return out


@dataclass
class Answer:
    text: str
    links: list[dict]
    confidence: float
    source: str
    topic: str | None = None


def _builtin(question: str, lang: str) -> Answer | None:
    qt = understand(question)
    q = f" {norm(question)} {' '.join(sorted(qt))} "
    best, best_score = None, 0.0
    for e in ENTRIES:
        score = 0.0
        for k in e.keywords:
            nk = norm(k).strip()
            if " " in nk:
                if f" {nk} " in q:
                    score += 2.5
            elif nk in qt or (len(nk) > 4 and nk.rstrip("s") in qt):
                score += 1.0
        if score > best_score:
            best, best_score = e, score
    if not best or best_score < 1.0:
        return None
    if best.key == "greeting" and len(qt) > 3:
        return None
    lang = lang if lang in best.answer else "en"
    return Answer(best.answer[lang], [{"label": label, "href": href} for label, href in best.links],
                  round(min(1.0, 0.45 + 0.18 * best_score), 2), "builtin", best.key)


_FALLBACK_HEADS = tuple(v[:40].lower() for v in FALLBACK.values())


def _is_fallback(answer: str | None) -> bool:
    a = (answer or "").strip().lower()
    return not a or a.startswith(_FALLBACK_HEADS)


async def _learned(db: AsyncSession, question: str) -> Answer | None:
    qt = tokens(question)
    if len(qt) < 2:
        return None
    rows = (await db.execute(select(AiInquiry.question, AiInquiry.answer).where(
        AiInquiry.is_reusable.is_(True), AiInquiry.answer.is_not(None)).order_by(AiInquiry.answered_at.desc()).limit(500))).all()
    best, best_sim = None, 0.0
    for q, a in rows:
        t = tokens(q)
        if not t or _is_fallback(a):      # GUIDE-026: a saved "no answer yet" reply must never be reused
            continue
        sim = len(qt & t) / len(qt | t)
        if sim > best_sim:
            best, best_sim = a, sim
    if best and best_sim >= 0.5:
        return Answer(best, [], round(best_sim, 2), "learned")
    return None


async def _remote(question: str, lang: str) -> Answer | None:
    if settings.AI_PROVIDER != "remote" or not settings.AI_ENGINE_URL:
        return None
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(8.0), transport=_transport) as c:
            r = await c.post(settings.AI_ENGINE_URL, json={"question": question, "language": lang},
                             headers={"X-PSF-Api-Key": settings.AI_ENGINE_KEY.get_secret_value() if settings.AI_ENGINE_KEY else ""})
        if r.status_code != 200:
            return None
        d = r.json()
        if not d.get("answer"):
            return None
        return Answer(str(d["answer"])[:4000], d.get("links") or [], float(d.get("confidence") or 0.6), "remote")
    except (httpx.HTTPError, ValueError):
        return None


def _overlap(qt: set[str], text_: str) -> float:
    useful = {w for w in qt if w not in LOWINFO}
    if not useful:
        return 0.0
    tt = tokens(text_)
    tt |= {w[:5] for w in tt if len(w) > 5}
    hit = sum(1 for w in useful if w in tt or (len(w) > 5 and w[:5] in tt))
    return hit / len(useful)


async def _memory_answer(db: AsyncSession, question: str) -> Answer | None:
    qt = understand(question)
    hits = await memory.search(db, sorted(w for w in qt if w not in LOWINFO), limit=5, kinds=("answer",))
    for h in hits:
        row = (await db.execute(text("SELECT questions FROM ai_knowledge WHERE knowledge_id = :i"),
                                {"i": h.knowledge_id})).scalar_one_or_none() or ""
        score = _overlap(qt, f"{h.title} {row}")
        if score >= 0.5:
            links = [{"label": "Read more", "href": h.url}] if h.url else []
            return Answer(h.body, links, round(min(1.0, 0.5 + score / 2), 2), "memory", h.title)
    return None


async def _content(db: AsyncSession, question: str) -> tuple[Answer | None, list[memory.Hit]]:
    qt = understand(question)
    hits = await memory.search(db, sorted(w for w in qt if w not in LOWINFO), limit=4,
                               kinds=("article", "event", "cluster", "newsletter", "page"))
    good = [h for h in hits if _overlap(qt, f"{h.title} {h.body[:1500]}") >= 0.5]
    if not good:
        return None, hits
    top = good[0]
    snippet = top.body[:280].rsplit(" ", 1)[0] + ("…" if len(top.body) > 280 else "")
    kind = {"article": "news", "event": "events", "cluster": "clusters", "newsletter": "newsletters"}.get(top.kind, "site")
    text_ = f"From PSF {kind}: **{top.title}**. {snippet}"
    links = [{"label": h.title[:60], "href": h.url} for h in good[:3] if h.url]
    return Answer(text_, links, 0.55, "content", top.kind), hits


_LLM_LOCK = asyncio.Semaphore(1)          # one question at a time on the CPU; others get the fast answer at once
_LLM_CACHE: dict[tuple[str, str], tuple[float, str]] = {}
_LLM_PAUSED_UNTIL = 0.0                     # after a timeout or error, skip the model for a while
_LOCAL_HOSTS = ("127.0.0.1", "localhost", "[::1]")


def _llm_base() -> str | None:
    """The model must run on THIS server: a non-local address is refused, so no question can leave PSF."""
    base = (settings.AI_ENGINE_URL or "http://127.0.0.1:11434").rstrip("/")
    host = base.split("://", 1)[-1].split("/", 1)[0].rsplit(":", 1)[0]
    return base if host in _LOCAL_HOSTS else None


async def _local_llm(question: str, lang: str, context: list[str]) -> Answer | None:
    """A small model on PSF's own server (Ollama). Only used when AI_PROVIDER=ollama; answers only from context.
    Never slows the site: busy → skipped, slow → cut at AI_LLM_TIMEOUT seconds, failing → paused 2 minutes,
    same question again → answered from a 6-hour cache."""
    global _LLM_PAUSED_UNTIL
    base = _llm_base()
    if settings.AI_PROVIDER != "ollama" or not context or base is None:
        return None
    key = (lang, " ".join(sorted(tokens(question))) or norm(question))
    hit = _LLM_CACHE.get(key)
    if hit and time.monotonic() - hit[0] < 6 * 3600:
        return Answer(hit[1], [], 0.6, "local-ai")
    if time.monotonic() < _LLM_PAUSED_UNTIL or _LLM_LOCK.locked():
        return None
    language = {"en": "English", "fr": "French", "rw": "Kinyarwanda"}[lang]
    system = ("You are the website assistant of the Private Sector Federation (PSF) Rwanda. Answer in " + language +
              ", in at most 3 short sentences, ONLY with facts from the context below. If the context does not contain"
              " the answer, say you are not sure and suggest contacting PSF (toll-free 2233). Never invent dates, fees,"
              " names or links.\n\nContext:\n" + "\n---\n".join(context)[:3500])
    async with _LLM_LOCK:
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(settings.AI_LLM_TIMEOUT), transport=_transport) as c:
                r = await c.post(f"{base}/api/chat", json={
                    "model": settings.AI_MODEL, "stream": False, "keep_alive": "30m",
                    "options": {"temperature": 0.2, "num_predict": 160, "num_ctx": 2048},
                    "messages": [{"role": "system", "content": system}, {"role": "user", "content": question}]})
            if r.status_code != 200:
                _LLM_PAUSED_UNTIL = time.monotonic() + 120
                return None
            txt = ((r.json().get("message") or {}).get("content") or "").strip()[:2000]
        except (httpx.HTTPError, ValueError):
            _LLM_PAUSED_UNTIL = time.monotonic() + 120
            return None
    if not txt:
        return None
    if len(_LLM_CACHE) > 500:
        _LLM_CACHE.clear()
    _LLM_CACHE[key] = (time.monotonic(), txt)
    return Answer(txt, [], 0.6, "local-ai")


_EMAIL_ASK = re.compile(r"\b(e-?mail|email address|adresse (e-?mail|électronique)|courriel|imeyili)\b", re.I)
_EMAIL_REPLY = {
    "en": ("PSF does not publish staff e-mail addresses, to protect them from spam. Open the person's profile under "
           "Leadership and press \u201cRequest e-mail\u201d: say who you are and why. Depending on your reason, the e-mail "
           "is shared with you or the PSF Secretariat answers you. For the Board, the CEO and the Deputy CEO, write to "
           "the Secretariat: secretariat@psf.org.rw."),
    "fr": ("La PSF ne publie pas les adresses e-mail du personnel, pour les protéger du spam. Ouvrez le profil de la "
           "personne (Leadership) et cliquez sur \u00ab Request e-mail \u00bb en indiquant qui vous êtes et pourquoi. Selon "
           "votre motif, l'adresse vous sera communiquée ou le Secrétariat vous répondra. Pour le Conseil, le CEO et le "
           "DCEO : secretariat@psf.org.rw."),
}


# ---- GUIDE-025: "Who is Clement Uwajeneza, Gad, James?" → answered from the PUBLIC leadership/staff list only ----
# Only people the website already lists (Board, Management, staff HR shows) can be named; private staff, e-mails,
# phone numbers and dates are never used. Unknown names fall through to the other engines (e.g. public figures).
_WHO = re.compile(r"^\s*(?:who\s+is|who\s*'?s|who\s+are|who\s+was|who\s+were|qui\s+(?:était|etait|a\s+été)|tell\s+me\s+about|do\s+you\s+know|qui\s+est|qui\s+sont|"
                  r"ni\s+nde|ninde)\s+(.+?)\s*[?.!]*\s*$", re.I)
_STOP = {"the", "of", "at", "psf", "mr", "mrs", "ms", "dr", "hon", "le", "la", "de", "du", "w", "wa", "and", "et", "na"}
_PEOPLE_CACHE: tuple[float, list[dict]] = (0.0, [])
_TITLE_ALIAS = {"ceo": "chief executive officer", "dceo": "deputy chief executive officer",
                "dg": "director general", "chair": "chairperson", "chairman": "chairperson"}


def _fold(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", t or "") if not unicodedata.combining(c)).lower()


async def _public_people() -> list[dict]:
    global _PEOPLE_CACHE
    if time.monotonic() - _PEOPLE_CACHE[0] < 300 and _PEOPLE_CACHE[1]:
        return _PEOPLE_CACHE[1]
    from app.db.session import AsyncSessionLocal
    from app.services.leadership import get_former, get_leadership
    async with AsyncSessionLocal() as adb:
        d = await get_leadership(adb)
        d["former"] = await get_former(adb)        # not on the website pages; the assistant may name them
    seen, out = set(), []
    groups = [("Board", d["board"])] + [(t["label"], t["people"]) for t in d["management"]["tiers"]] + \
        [(g["department"] or "Staff", sg["people"]) for g in d["staff"]["groups"] for sg in g["subgroups"]]
    for group, people in groups:
        for p in people:
            if p["user_id"] in seen:
                continue
            seen.add(p["user_id"])
            out.append({"name": p["name"], "title": p["title"], "department": p.get("department"), "group": group,
                        "username": p["username"], "bio": p.get("bio") or "", "board": group == "Board"})
    # GUIDE-029: past mandates (public former Board members, CEOs, Directors), with their dates
    former = d.get("former") or {}
    for f in (former.get("board") or []) + (former.get("management") or []):
        out.append({"name": f["name"], "title": f["title"], "department": None, "group": "Former",
                    "bio": f.get("bio") or "", "acting": bool(f.get("acting")),
                    "username": f.get("username"), "board": f.get("tier") == "board", "former": True,
                    "from": f.get("from"), "to": f.get("to")})
    _PEOPLE_CACHE = (time.monotonic(), out)
    return out


_PAST = {"former", "formal", "previous", "past", "ex", "old", "earlier", "ancien", "ancienne", "precedent", "was", "were"}


def _match(query: str, people: list[dict], past: bool = False) -> list[dict]:
    """Names match anyone (current or former). A title ("who is the Director of Finance?") matches the CURRENT
    holder; former holders only when the question says former/previous/was, or nobody holds it now."""
    words = re.findall(r"[a-z0-9']+", _fold(query))
    past = past or any(w in _PAST for w in words)
    toks = [t for t in words if t not in _STOP and t not in _PAST]
    if not toks:
        return []
    names = [p for p in people if all(t in re.findall(r"[a-z0-9']+", _fold(p["name"])) for t in toks)]
    if names:
        return names
    now = [p for p in people if not p.get("former")]
    old = [p for p in people if p.get("former")]
    first, second = (old, now) if past else (now, old)
    return _match_title(toks, first) or _match_title(toks, second)


def _match_title(toks: list[str], people: list[dict]) -> list[dict]:
    phrase = " ".join(_TITLE_ALIAS.get(t, t) for t in toks)
    ptoks = phrase.split()
    by_title = [p for p in people if all(t in re.findall(r"[a-z0-9']+", _fold(p["title"])) for t in ptoks)]
    exact = [p for p in by_title if " ".join(re.findall(r"[a-z0-9']+", _fold(p["title"]))) == phrase]
    if exact:
        return exact
    return by_title if any(len(t) >= 3 for t in ptoks) else []


def _year_span(p: dict, lang: str) -> str:
    def nice(d):
        if not d:
            return "?"
        y, m, _ = d.split("-")
        months = (["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
                   "novembre", "décembre"] if lang == "fr" else
                  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
                   "November", "December"])
        return f"{months[int(m) - 1]} {y}"
    return f"{nice(p.get('from'))} – {nice(p.get('to'))}"


def _intro(p: dict, lang: str) -> str:
    if p.get("former"):
        span = _year_span(p, lang)
        if lang == "fr":
            role = ("par intérim " if p.get("acting") else "") + p["title"]
            head = f"{p['name']} a été {role} à la PSF ({span}) et n'occupe plus ce poste."
        else:
            head = f"{p['name']} served as {'Acting ' if p.get('acting') else ''}{p['title']} at PSF ({span}) " \
                   f"and no longer holds this role."
        bio = re.sub(r"\s+", " ", p.get("bio") or "").strip()
        if bio:
            short = " ".join(re.split(r"(?<=[.!?])\s", bio)[:2])
            head += " " + (short if len(short) <= 320 else short[:317].rsplit(" ", 1)[0] + "…")
        return head
    where = f" ({p['department']})" if p.get("department") and not p["board"] and p["department"] not in p["title"] else ""
    if lang == "fr":
        head = f"{p['name']} est {p['title']}{where} à la PSF." if not p["board"] else \
            f"{p['name']} est membre du Conseil d'administration de la PSF ({p['title']})."
    else:
        head = f"{p['name']} is {p['title']}{where} at PSF." if not p["board"] else \
            f"{p['name']} is on the PSF Board ({p['title']})."
    bio = re.sub(r"\s+", " ", p["bio"]).strip()
    if bio:
        first = re.split(r"(?<=[.!?])\s", bio)
        short = " ".join(first[:2])
        head += " " + (short if len(short) <= 320 else short[:317].rsplit(" ", 1)[0] + "…")
    return head


async def _who_is(question: str, lang: str) -> Answer | None:
    m = _WHO.match(question or "")
    if not m:
        return None
    try:
        people = await _public_people()
    except Exception:  # noqa: BLE001 - the people list is a bonus; never break the assistant
        return None
    names = [n.strip() for n in re.split(r",|;|&|\band\b|\bet\b|\bna\b", m.group(1), flags=re.I) if n.strip()]
    found, missing = [], []
    past = bool(re.search(r"\b(was|were|former|formal|previous|past|ex|était|etait|ancien|ancienne)\b", question, re.I))
    for n in names[:5]:
        hits = _match(n, people, past)
        (found.append((n, hits)) if hits else missing.append(n))
    if not found:
        return None
    parts, links = [], []
    for n, hits in found:
        if len(hits) > 3:
            parts.append((f"Several people match “{n}”: " if lang != "fr" else f"Plusieurs personnes correspondent à « {n} » : ")
                         + ", ".join(f"{h['name']} ({h['title']})" for h in hits[:6]) + ".")
            continue
        for h in hits:
            parts.append(_intro(h, lang))
            if h.get("username"):
                links.append({"label": h["name"], "href": f"/leadership/{h['username']}"})
    for n in missing:
        parts.append(f"“{n}” is not on PSF's public leadership or staff list." if lang != "fr"
                     else f"« {n} » ne figure pas sur la liste publique de la PSF.")
    links.append({"label": "Leadership & staff", "href": "/leadership"})
    return Answer("\n\n".join(parts), links[:6], 0.92, "people", "people")


async def answer(db: AsyncSession, question: str, lang: str = "en") -> Answer:
    lang = lang if lang in ("en", "fr", "rw") else "en"
    if _EMAIL_ASK.search(question or "") and not re.search(r"\b(psf|secretariat|info|general|office)\b", question or "", re.I):
        # GUIDE-024: someone's e-mail → explain the request route, never reveal an address
        return Answer(_EMAIL_REPLY.get(lang, _EMAIL_REPLY["en"]),
                      [{"label": "Leadership & staff", "href": "/leadership"}, {"label": "Contact PSF", "href": "/contact"}],
                      0.9, "builtin")
    who = await _who_is(question, lang)
    if who:
        return who
    for found in (await _remote(question, lang), await _learned(db, question), await _memory_answer(db, question)):
        if found:
            return found
    built = _builtin(question, lang)
    if built and built.confidence >= 0.8:
        return built
    content, hits = await _content(db, question)
    if settings.AI_PROVIDER == "ollama":
        ctx = ([built.text] if built else []) + [f"{h.title}: {h.body[:900]}" for h in hits[:3]]
        llm = await _local_llm(question, lang, ctx)
        if llm:
            llm.links = (built.links if built else []) + (content.links if content else [])
            return llm
    for found in (built, content):
        if found:
            return found
    return Answer(FALLBACK[lang], [{"label": "Contact PSF", "href": "/contact"}], 0.0, "fallback")
