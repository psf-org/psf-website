"""Trade-mission application form (GUIDE-022): the organiser chooses, renames, reorders and adds fields per mission.

The list is stored in trade_missions.metadata["form"]["fields"]; an empty list means the default form below.
* builtin fields are columns of trade_mission_registrations (name and e-mail are always on and required);
* other fields are free: their answers go to registrations.answers (JSONB).
Field: key, label, type (text|email|tel|url|number|textarea|select|multiselect|checkbox|date), required, enabled,
options (select/multiselect), help.
"""

import re
from typing import Any

from fastapi import HTTPException

BUILTIN = {"registrant_name", "registrant_email", "registrant_phone", "company_name", "job_title", "industry",
           "is_psf_member", "objectives"}
ALWAYS = {"registrant_name", "registrant_email"}
TYPES = {"text", "email", "tel", "url", "number", "textarea", "select", "multiselect", "checkbox", "date"}

# Only name and e-mail are required by default (older missions keep working); the organiser marks others required.
DEFAULT_FIELDS: list[dict] = [
    {"key": "registrant_name", "label": "Full name", "type": "text", "required": True},
    {"key": "registrant_email", "label": "E-mail", "type": "email", "required": True},
    {"key": "registrant_phone", "label": "Phone", "type": "tel"},
    {"key": "company_name", "label": "Business name", "type": "text"},
    {"key": "job_title", "label": "Your position in the business", "type": "text"},
    {"key": "company_tin", "label": "TIN (business tax number)", "type": "text"},
    {"key": "industry", "label": "Sector", "type": "select",
     "options": ["Agriculture & livestock", "Agro-processing", "Manufacturing", "Construction", "ICT", "Tourism & hospitality",
                 "Trade & distribution", "Transport & logistics", "Financial services", "Energy", "Mining", "Creative & fashion", "Other"]},
    {"key": "area_of_interest", "label": "What are you looking for?", "type": "multiselect",
     "options": ["Export / new buyers", "Import / suppliers", "Investment & partners", "Technology & machinery", "Learning visits"]},
    {"key": "products", "label": "Products or services you will present", "type": "textarea"},
    {"key": "company_size", "label": "Number of employees", "type": "select", "options": ["1-10", "11-50", "51-200", "Over 200"]},
    {"key": "website", "label": "Website or social media page", "type": "url"},
    {"key": "is_psf_member", "label": "I am a PSF member", "type": "checkbox"},
    {"key": "objectives", "label": "Anything else the organiser should know", "type": "textarea"},
]


def _clean_field(f: dict) -> dict:
    key = re.sub(r"[^a-z0-9_]", "_", str(f.get("key") or f.get("label") or "").strip().lower())[:40].strip("_")
    if not key:
        raise HTTPException(status_code=422, detail="Every field needs a name")
    t = f.get("type") if f.get("type") in TYPES else "text"
    out = {"key": key, "label": str(f.get("label") or key).strip()[:120], "type": t,
           "required": bool(f.get("required")) or key in ALWAYS, "enabled": key in ALWAYS or f.get("enabled", True) is not False,
           "help": str(f.get("help") or "").strip()[:200] or None}
    if t in ("select", "multiselect"):
        opts = [str(o).strip()[:80] for o in (f.get("options") or []) if str(o).strip()][:40]
        if not opts:
            raise HTTPException(status_code=422, detail=f"'{out['label']}' needs at least one choice")
        out["options"] = opts
    if key == "registrant_email":
        out["type"] = "email"
    if key == "is_psf_member":
        out["type"] = "checkbox"
    out["builtin"] = key in BUILTIN
    return out


def fields_for(mission) -> list[dict]:
    cfg = ((mission.extra_metadata or {}).get("form") or {}).get("fields") or []
    return [_clean_field(f) for f in (cfg or DEFAULT_FIELDS)]


def validate_config(fields: list[dict]) -> list[dict]:
    out, seen = [], set()
    for f in fields[:40]:
        c = _clean_field(f)
        if c["key"] in seen:
            raise HTTPException(status_code=422, detail=f"Two fields are called '{c['key']}'")
        seen.add(c["key"])
        out.append(c)
    for k in ALWAYS:
        if k not in seen:
            out.insert(0, _clean_field(next(d for d in DEFAULT_FIELDS if d["key"] == k)))
    return out


def check_answers(fields: list[dict], builtin_values: dict, answers: dict[str, Any]) -> dict:
    """Required fields present; only known extra keys kept; values trimmed to sane sizes."""
    clean, missing = {}, []
    for f in fields:
        if not f["enabled"]:
            continue
        k = f["key"]
        v = builtin_values.get(k) if f["builtin"] else (answers or {}).get(k)
        if f["type"] == "multiselect":
            v = [str(x)[:80] for x in (v or []) if str(x).strip() and (not f.get("options") or str(x) in f["options"])][:20]
            empty = not v
        elif f["type"] == "checkbox":
            v, empty = bool(v), False
        else:
            v = (str(v).strip()[:2000] if v is not None else "")
            if f["type"] == "select" and v and f.get("options") and v not in f["options"]:
                v = ""
            empty = not v
        if f["required"] and empty:
            missing.append(f["label"])
        if not f["builtin"] and not empty:
            clean[k] = v
    if missing:
        raise HTTPException(status_code=422, detail="Please fill in: " + ", ".join(missing))
    return clean
