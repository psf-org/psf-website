"""Turn the HR staff list (xlsx) into one reviewable SQL transaction for psf_accounts.

    python3 tools/staff_import.py --xlsx ~/psf-private/PSF-Staff-Report-2026-10-19.xlsx \
        --extra ~/psf-private/staff-extra.csv --out ~/psf-private/staff-import.sql
    psql -h 127.0.0.1 -U accounts_app -d psf_accounts -f ~/psf-private/staff-import.sql              # dry run, rolls back
    psql -h 127.0.0.1 -U accounts_app -d psf_accounts -v apply=1 -f ~/psf-private/staff-import.sql   # writes

Existing accounts are matched (email, then name, then same letters in another order) and updated; nobody is deleted.
People in the database but not in the list are hidden from the public pages and listed for HR to decide.
The xlsx holds personal data: keep it and the generated SQL in ~/psf-private, never in the repository.
Needs only the Python standard library, plus argon2-cffi (api/.venv) to give new accounts an unusable password.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import secrets
import sys
import unicodedata
import zipfile
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from xml.etree import ElementTree as ET

LIST_DATE = date(2026, 10, 19)
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
RELS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

# ---------------------------------------------------------------------------------------------
# Reference data
# ---------------------------------------------------------------------------------------------
DISTRICTS = {
    "Kigali": ["Gasabo", "Kicukiro", "Nyarugenge"],
    "Eastern": ["Bugesera", "Gatsibo", "Kayonza", "Kirehe", "Ngoma", "Nyagatare", "Rwamagana"],
    "Northern": ["Burera", "Gakenke", "Gicumbi", "Musanze", "Rulindo"],
    "Southern": ["Gisagara", "Huye", "Kamonyi", "Muhanga", "Nyamagabe", "Nyanza", "Nyaruguru", "Ruhango"],
    "Western": ["Karongi", "Ngororero", "Nyabihu", "Nyamasheke", "Rubavu", "Rusizi", "Rutsiro"],
}
PROVINCE_OF = {d.lower(): p for p, ds in DISTRICTS.items() for d in ds}
DM_CODES = {d: f"PS{n}" for d, n in zip(sorted(d for ds in DISTRICTS.values() for d in ds), range(70, 100))}
RM_CODES = {"Kigali": "PS40", "Eastern": "PS41", "Northern": "PS42", "Southern": "PS43", "Western": "PS44"}

# Department acronyms as they exist in psf_accounts (042 creates HS and ED).
SECTION_DEPT = {"ceo office": "COF", "advocacy": "ADV", "operations": "OPS", "health scheme": "HS",
                "imanzi business institute": "IBI", "entrepreneurs desk": "ED", "regional managers": "OPS",
                "district managers": "OPS"}


@dataclass
class Canon:
    name: str
    code: str | None = None          # preferred existing code
    aliases: tuple = ()
    tier: str | None = None
    order: int = 0
    level: int = 5
    role: str = "R09"
    dept: str | None = None          # department acronym that overrides the section
    public: bool = True
    title_override: str | None = None


C = Canon
CANON: dict[str, Canon] = {
    "ceo": C("Chief Executive Officer", "PS01", tier="ceo", order=1, level=1, role="R06"),
    "dceo": C("Deputy Chief Executive Officer", None, ("deputy ceo", "dceo", "deputy chief executive officer"),
              tier="deputy", order=1, level=2, role="R06"),
    "coo": C("Chief Operating Officer", "PS03", ("chief of operations",), tier="executive", order=1, level=2, role="R06"),
    "dhr": C("Director of Human Resources", "PS09", tier="director", order=1, level=3, role="R06"),
    "dfin": C("Director of Finance", "PS08", tier="director", order=2, level=3, role="R06"),
    "dops": C("Director of Operations", "PS11", tier="director", order=3, level=3, role="R06"),
    "daudit": C("Director of Internal Audit", "PS10", ("director of audit",), tier="director", order=4, level=3, role="R06"),
    "dadv": C("Director of Advocacy", None, ("director of advocacy",), tier="director", order=5, level=3, role="R06"),
    "dibi": C("Executive Director of IBI", "PS06", ("executive director of ibi/psf", "executive director of imanzi business institute"),
              tier="director", order=9, level=3, role="R06"),
    "ded": C("Executive Director of Entrepreneurs Desk", None, (), tier="director", order=10, level=3, role="R06", dept="ED"),
    "advisor": C("Executive Advisor to the CEO", "PS04", ("executive advisor to the ceo 1",), tier="senior", order=1, level=3, role="R10"),
    "legal": C("Legal Officer", "PS19", ("legal advisor",), tier="senior", order=2, level=4, role="R09"),
    "hme": C("Head of Monitoring and Evaluation", "PS30", tier="senior", order=3, level=4, role="R08"),
    "hcomm": C("Head of Communications and Marketing", "PS22", tier="senior", order=4, level=4, role="R08"),
    "hprov": C("Head of Provinces and Districts Coordination", "PS33", tier="senior", order=5, level=4, role="R08"),
    "hit": C("Head of Information Technology", "PS102", tier="senior", order=6, level=4, role="R02", dept="IT"),
    "hdigital": C("Head of Digitalization", "PS101", level=4, role="R02", dept="IT"),
    "hsoft": C("Head of Software Development", "PS100", level=4, role="R02", dept="IT"),
    "chief_acc": C("Chief Accountant", None, level=4, role="R09"),
    "accountant": C("Accountant", "PS17", level=5, role="R09"),
    "driver": C("Driver", None, level=7, role="R09", public=False),
    "h_emp": C("Head of Employment and Labor Relations", "PS23", level=4, role="R08"),
    "h_ppd": C("Head of PPD", "PS31", level=4, role="R08"),
    "h_inst": C("Head of Institutional Relations", "PS27", level=4, role="R08"),
    "h_policy": C("Head of Policy Analysis", None, level=4, role="R08"),
    "h_tneg": C("Head of Trade Negotiations", None, level=4, role="R08"),
    "call": C("Call Center Agent", None, level=6, role="R09"),
    "h_internal": C("Head of Logistics and Internal Services", "PS28", ("head of internal services",), level=4, role="R08"),
    "h_member": C("Head of Membership and Golden Circle Coordination", "PS29", level=4, role="R08"),
    "h_spiu": C("Head of SPIU", None, ("head of psf spiu",), level=4, role="R08"),
    "h_industry": C("Head of Industry Cluster", "PS25", level=4, role="R08"),
    "h_service": C("Head of Service Cluster", None, ("head of services cluster",), level=4, role="R08"),
    "h_agri": C("Head of Agriculture and Livestock Cluster", "PS20", level=4, role="R08"),
    "h_tradecl": C("Head of Trade Cluster", None, (), level=4, role="R08"),
    "h_special": C("Head of Specialized Cluster", None, ("head of specialised cluster",), level=4, role="R08"),
    "maint": C("Chief Maintenance Officer", None, ("chief of maintenance officer",), level=5, role="R09"),
    "h_proc": C("Head of Procurement", "PS32", level=4, role="R08"),
    "h_central": C("Head of Central Secretariat", "PS21", level=4, role="R08"),
    "h_expo": C("Head of Expo Secretariat", "PS24", level=4, role="R08"),
    "care": C("Customer Care Relations Officer", None, level=6, role="R09"),
    "courier": C("Courier", None, ("psf courier services",), level=7, role="R09", public=False),
    "welfare": C("Assistant Welfare Officer", None, level=7, role="R09", public=False),
    "hs_coord": C("Health Scheme Coordinator", None, level=5, role="R35"),
    "hs_head": C("Head of Health Scheme", None, level=4, role="R08"),
    "hs_acc": C("Health Scheme Accountant", None, level=6, role="R09"),
    "ibi_admin": C("Admin and Finance Officer, IBI", None, level=5, role="R09"),
    "ed_pm": C("Programme Manager, Entrepreneurs Desk", None, ("program manager for entrepreneurs desk",), level=5, role="R09", dept="ED"),
    "ed_acc": C("Accountant, Entrepreneurs Desk", None, ("accountant for entrepreneurs desk",), level=6, role="R09", dept="ED"),
}
for _prov, _code in RM_CODES.items():
    _name = "Kigali City Coordinator" if _prov == "Kigali" else f"Regional Manager, {_prov} Province"
    CANON[f"rm_{_prov.lower()}"] = C(_name, _code, (f"provincial coordinator @{_prov.lower()}",), level=5, role="R20")
for _d, _code in DM_CODES.items():
    CANON[f"dm_{_d.lower()}"] = C(f"District Manager, {_d}", _code, (f"district manager @{_d.lower()}",), level=6, role="R20")

# Sheet "Position" text → canonical key (matched on the lowercased text after any "XX - " prefix).
POSITION_RULES = [
    (r"director hr|director of human", "dhr"),
    (r"director of internal audit", "daudit"),
    (r"director of finance", "dfin"),
    (r"executive advisor to the ceo", "advisor"),
    (r"legal officer", "legal"),
    (r"monitoring", "hme"),
    (r"^chief accountant", "chief_acc"),
    (r"health scheme accountant", "hs_acc"),
    (r"accountant for entrepreneurs", "ed_acc"),
    (r"accountant", "accountant"),
    (r"director of advocacy", "dadv"),
    (r"employment and labou?r", "h_emp"),
    (r"head of ppd", "h_ppd"),
    (r"communication", "hcomm"),
    (r"institutional relations", "h_inst"),
    (r"policy analysis", "h_policy"),
    (r"trade negotiation", "h_tneg"),
    (r"call cent", "call"),
    (r"chief of operations|chief operating", "coo"),
    (r"director of operations", "dops"),
    (r"internal services", "h_internal"),
    (r"membership", "h_member"),
    (r"provinces and district", "hprov"),
    (r"digitali[sz]ation", "hdigital"),
    (r"software", "hsoft"),
    (r"head of information technology", "hit"),
    (r"spiu", "h_spiu"),
    (r"industry cluster", "h_industry"),
    (r"service cluster", "h_service"),
    (r"agriculture", "h_agri"),
    (r"trade cluster", "h_tradecl"),
    (r"speciali[sz]ed cluster", "h_special"),
    (r"maintenance", "maint"),
    (r"procurement", "h_proc"),
    (r"central secretariat", "h_central"),
    (r"expo secre", "h_expo"),
    (r"customer care", "care"),
    (r"driver", "driver"),
    (r"currier|courier", "courier"),
    (r"welfare", "welfare"),
    (r"health scheme coordinator", "hs_coord"),
    (r"head of health scheme", "hs_head"),
    (r"executive director of imanzi|executive director of ibi", "dibi"),
    (r"admin & finance|admin and finance", "ibi_admin"),
    (r"executive director for entrepreneurs|executive director of entrepreneurs", "ded"),
    (r"program(me)? manager for entrepreneurs", "ed_pm"),
    (r"deputy chief executive|deputy ceo|^dceo", "dceo"),
    (r"^chief executive officer|^ceo$", "ceo"),
]

# Names written all in capitals in the sheet: first name, last name.
NAME_SPLIT = {
    "ALBERT MUGISHA": ("Albert", "MUGISHA"),
    "ANNICK KOBUSINGA": ("Annick", "KOBUSINGA"),
    "MARIE CLAIRE MUREKARERWE": ("Marie Claire", "MUREKARERWE"),
    "IRADUKUNDA EMMA ISABELLE": ("Emma Isabelle", "IRADUKUNDA"),
}
# Acting appointments (title shown publicly, seat stays the director's seat).
ACTING = {"ag. director of finance": "Acting Director of Finance"}
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


# ---------------------------------------------------------------------------------------------
# xlsx reading (standard library only)
# ---------------------------------------------------------------------------------------------
def read_xlsx(path: Path) -> list[list[str]]:
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        first = wb.find("m:sheets/m:sheet", NS).get(RELS)
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = next(r.get("Target") for r in rels if r.get("Id") == first)
        sheet = ET.fromstring(z.read("xl/" + target.lstrip("/").removeprefix("xl/")))
    rows = []
    for row in sheet.iter(f"{{{NS['m']}}}row"):
        cells: dict[int, str] = {}
        for c in row.findall("m:c", NS):
            ref = re.match(r"([A-Z]+)", c.get("r")).group(1)
            col = 0
            for ch in ref:
                col = col * 26 + ord(ch) - 64
            kind, v = c.get("t"), c.find("m:v", NS)
            if kind == "s" and v is not None:
                val = shared[int(v.text)]
            elif kind == "inlineStr":
                val = "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t"))
            else:
                val = v.text if v is not None else ""
            cells[col - 1] = (val or "").strip()
        if cells:
            rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
    return rows


# ---------------------------------------------------------------------------------------------
# Cleaning
# ---------------------------------------------------------------------------------------------
@dataclass
class Person:
    first: str
    last: str
    section: str
    area: str
    position_text: str
    canon: str
    gender: str
    nid: str | None
    passport: str | None
    phone: str | None
    email: str
    private_email: str | None
    join_date: date | None
    study: str
    province: str | None
    district: str | None
    title_override: str | None = None
    notes: list = field(default_factory=list)


def ascii_lower(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def split_name(full: str) -> tuple[str, str]:
    full = re.sub(r"\s+", " ", full).strip()
    if full.upper() in NAME_SPLIT:
        return NAME_SPLIT[full.upper()]
    parts = full.split(" ")
    upper = [p for p in parts if p.isupper() and len(p) > 1]
    lower = [p for p in parts if not (p.isupper() and len(p) > 1)]
    if upper and lower:
        return " ".join(lower), " ".join(upper)
    return " ".join(parts[:-1]).title(), parts[-1].upper()


def parse_date(raw: str) -> date | None:
    """'01st Sept, 2016', 'April, 2026', '30th , June, 2010', '10st Jan, 2026' → date; a missing day is the 1st."""
    s = ascii_lower(raw or "").replace(",", " ")
    if not s.strip() or "none" in s:
        return None
    y = re.search(r"\b(19|20)\d{2}\b", s)
    mm = re.search(r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", s)
    if not (y and mm):
        return None
    d = re.search(r"\b(\d{1,2})\s*(?:st|nd|rd|th)?\b", s[: mm.start()])
    try:
        return date(int(y.group(0)), MONTHS[mm.group(1)], int(d.group(1)) if d else 1)
    except ValueError:
        return date(int(y.group(0)), MONTHS[mm.group(1)], 1)


def phone(raw: str) -> str | None:
    digits = re.sub(r"\D", "", raw or "")
    digits = digits.removeprefix("250")
    if len(digits) == 9 and digits.startswith("7"):
        digits = "0" + digits
    return "250" + digits[1:] if re.fullmatch(r"07\d{8}", digits) else None


def canon_of(position: str) -> str | None:
    text = ascii_lower(re.sub(r"^\s*[A-Z]{1,5}\s*[-–]\s*", "", position.strip()))
    for pattern, key in POSITION_RULES:
        if re.search(pattern, text):
            return key
    return None


def section_of(title: str) -> str | None:
    t = ascii_lower(title)
    for k in SECTION_DEPT:
        if k in t:
            return k
    return None


def load_sheet(path: Path) -> tuple[list[Person], list[str]]:
    rows, people, problems = read_xlsx(path), [], []
    section, province_header = None, None
    for r in rows:
        first = r[0] if r else ""
        if len([c for c in r if c]) == 1 and first:
            sec = section_of(first)
            if sec:
                section = sec
                continue
            if first.upper() in ("CITY OF KIGALI", "EASTERN PROVINCE", "NORTHERN PROVINCE", "SOUTHERN PROVINCE", "WESTERN PROVINCE"):
                province_header = "Kigali" if "KIGALI" in first.upper() else first.split()[0].title()
            continue
        if len(r) < 9 or not r[1] or not re.fullmatch(r"\d+", first or "") or not section:
            continue
        name, area, position, sex, ident, tel, mail, joined, study = (r + [""] * 10)[1:10]
        f, l = split_name(name)
        key = canon_of(position)
        area_l = ascii_lower(area)
        prov = district = None
        if section in ("district managers",):
            district = next((d for d in PROVINCE_OF if d == area_l.strip()), None)
            prov = PROVINCE_OF.get(district or "", province_header)
            key = f"dm_{district}" if district else None
        elif section == "regional managers":
            prov = "Kigali" if "kigali" in area_l else area.split()[0].title()
            key = f"rm_{prov.lower()}"
        else:
            district = re.sub(r"\(.*\)", "", area_l).strip() or None
            prov = PROVINCE_OF.get(district or "", "Kigali")
        p = Person(first=f, last=l, section=section, area=area.title() if area.isupper() else area, position_text=position,
                   canon=key or "", gender={"m": "male", "f": "female"}.get(ascii_lower(sex)[:1], "unspecified"),
                   nid=None, passport=None, phone=phone(tel), email=(mail or "").strip().lower(), private_email=None,
                   join_date=parse_date(joined), study=study, province=prov, district=district.title() if district else None)
        if not key:
            problems.append(f"{name}: position “{position}” is not mapped; row skipped")
            continue
        acting = ACTING.get(ascii_lower(position).strip())
        if acting:
            p.title_override = acting
        ident = re.sub(r"\s", "", ident or "")
        if re.fullmatch(r"\d{16}", ident):
            p.nid = ident
        elif re.fullmatch(r"[A-Z]{1,3}\d{5,9}", ident.upper()):
            p.passport = ident.upper()
        elif ident and ident.upper() != "NONE":
            p.notes.append(f"ID “{ident}” is not a 16-digit national ID or a passport number; not saved")
        if not p.phone:
            p.notes.append(f"phone “{tel}” is not a Rwandan mobile number; not saved")
        if joined and not p.join_date and "none" not in joined.lower():
            p.notes.append(f"date joined “{joined}” could not be read")
        if not p.email.endswith("@psf.org.rw"):
            p.private_email = p.email or None
        if p.gender == "male" and re.search(r"(ee|ette|ine)$", ascii_lower(f)):
            p.notes.append("sex is M in the list; check")
        people.append(p)
    # identity numbers must be unique: if two people share one, neither is saved
    seen: dict[str, list[Person]] = {}
    for p in people:
        if p.nid:
            seen.setdefault(p.nid, []).append(p)
    for group in seen.values():
        if len(group) > 1:
            for p in group:
                p.notes.append(f"national ID shared with {', '.join(f'{o.first} {o.last}' for o in group if o is not p)}; not saved")
                p.nid = None
    return people, problems


def apply_extra(people: list[Person], path: Path | None, skipped: list[str] | None = None) -> list[str]:
    """CSV rows for people missing from the xlsx (new CEO, Deputy CEO) or corrections to a listed person.
    Columns: first_name,last_name,position,section,sex,phone,email,date_joined,title_override,level_of_study.
    A row whose name is already in the xlsx only overrides the columns that are filled in.
    A new person without position or official email is not imported (listed in `skipped`); everyone else is."""
    if not path:
        return []
    problems = []
    by_name = {name_key(p.first, p.last): p for p in people}
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            row = {k.strip(): (v or "").strip() for k, v in row.items() if k}
            if not row.get("first_name"):
                continue
            who = f"{row['first_name']} {row.get('last_name', '')}"
            if "X" in row.get("phone", "").upper().replace("+", "") or "-email@" in row.get("email", ""):
                problems.append(f"{who}: write the real phone number and email in {path.name}")
                continue
            key = canon_of(row["position"]) if row.get("position") else None
            if row.get("position") and not key:
                problems.append(f"{who}: position “{row['position']}” is not mapped")
                continue
            p = by_name.get(name_key(row["first_name"], row.get("last_name", "")))
            if p is None:
                if not (key and row.get("email")):
                    missing = " and ".join(x for x, v in (("position", key), ("email", row.get("email"))) if not v)
                    (skipped if skipped is not None else problems).append(
                        f"{who}: not in the staff list and has no {missing} in {path.name}; not imported this time")
                    continue
                p = Person(first=row["first_name"], last=row.get("last_name", "").upper(), section="ceo office", area="Kicukiro (HQ)",
                           position_text=row["position"], canon=key, gender="unspecified", nid=None, passport=None, phone=None,
                           email="", private_email=None, join_date=None, study="", province="Kigali", district="Kicukiro")
                people.append(p)
                by_name[name_key(p.first, p.last)] = p
            if key:
                p.canon, p.position_text = key, row["position"]
            if row.get("section") and section_of(row["section"]):
                p.section = section_of(row["section"])
            if row.get("sex"):
                p.gender = {"m": "male", "f": "female"}.get(row["sex"].lower()[:1], "unspecified")
            if row.get("phone"):
                p.phone = phone(row["phone"])
                if not p.phone:
                    problems.append(f"{who}: phone “{row['phone']}” is not a Rwandan mobile number")
            if row.get("email"):
                p.email = row["email"].lower()
                p.private_email = None if p.email.endswith("@psf.org.rw") else p.email
            if row.get("date_joined"):
                p.join_date = parse_date(row["date_joined"])
            if row.get("title_override"):
                p.title_override = row["title_override"]
            if row.get("level_of_study"):
                p.study = row["level_of_study"]
    return problems


# ---------------------------------------------------------------------------------------------
# Education text → staff_education rows
# ---------------------------------------------------------------------------------------------
def education(study: str) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    for part in re.split(r"\s*[|+]\s*", study or ""):
        t = part.strip(" .")
        if not t:
            continue
        low = ascii_lower(t)
        if re.fullmatch(r"\(?(on ?going|in progress)\)?", low):
            if out:
                out[-1] = (out[-1][0], out[-1][1], "ongoing")
            continue
        status = "ongoing" if re.search(r"on ?going|in progress", low) else "completed"
        if re.search(r"\bmba\b|master|m\.sc|\bm\.?a\b|m\.b\.a", low):
            level = "masters"
        elif re.search(r"post ?graduate diploma", low):
            level = "pg_diploma"
        elif re.search(r"bachelor|b\.sc|\bbba\b|b\.a\b|b\.s\b|\ba0\b|bachelors", low):
            level = "bachelor"
        elif re.search(r"\ba1\b|advanced diploma|university diploma", low):
            level = "a1"
        elif re.search(r"cpa|certified public", low) or re.search(r"driver|rider|licen[cs]ed|categor", low):
            level = "professional"
        elif re.search(r"certificate|a-level", low):
            level = "certificate"
        elif out:
            # "Bachelor in Human and Social Science | Regional Development": a continuation of the previous field
            out[-1] = (out[-1][0], f"{out[-1][1]}, {t}"[:200], out[-1][2])
            continue
        else:
            level = "professional"
        field_txt = re.sub(r"\s*\((?:ongoing|in progress|on going)\)|\s*[-–]?\s*(on ?going|in progress)\s*$", "", t, flags=re.IGNORECASE).strip()
        out.append((level, field_txt[:200], status))
    return out


# ---------------------------------------------------------------------------------------------
# SQL output
# ---------------------------------------------------------------------------------------------
def q(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, date):
        return f"DATE '{v.isoformat()}'"
    return "'" + str(v).replace("'", "''") + "'"


def name_key(first: str, last: str) -> str:
    return " ".join(sorted(re.sub(r"[^a-z ]", " ", ascii_lower(f"{first} {last}")).split()))


def letters_key(first: str, last: str) -> str:
    return "".join(sorted(re.sub(r"[^a-z]", "", ascii_lower(f"{first}{last}"))))


def unusable_hash() -> str:
    try:
        from argon2 import PasswordHasher
    except ImportError:
        sys.exit("argon2-cffi is missing: run this script with api/.venv/bin/python")
    return PasswordHasher().hash(secrets.token_urlsafe(32))


SQL_HEAD = r"""-- Generated by tools/staff_import.py on {today}. Source: HR staff list of {list_date}.
-- Dry run (default) prints the report and rolls back. Write with:  psql ... -v apply=1 -f this-file
\set ON_ERROR_STOP on
\if :{{?apply}}
\else
\set apply 0
\endif
\pset footer off
BEGIN;

CREATE TEMP TABLE canon_pos (key text PRIMARY KEY, name text, pref_code text, aliases text[], tier text, ord int,
  level int, role text, dept text, code text) ON COMMIT DROP;
CREATE TEMP TABLE stg (row_no int, first text, last text, name_key text, letters_key text, email text, private_email text,
  phone text, gender text, nid text, passport text, join_date date, section_dept text, canon text, title_override text,
  public boolean, work_location text, province text, district text, education jsonb, password_hash text,
  user_id bigint, match_by text, position_code text, department_code text, role_code text, is_new boolean DEFAULT false)
  ON COMMIT DROP;
"""

SQL_BODY = r"""
-- Positions: use the existing seat when the code or the name matches, otherwise create one.
DO $$
DECLARE
  c record;
  found text;
  next_no int;
BEGIN
  FOR c IN SELECT * FROM canon_pos ORDER BY key LOOP
    found := NULL;
    IF c.pref_code IS NOT NULL THEN
      SELECT position_code INTO found FROM positions WHERE position_code = c.pref_code;
    END IF;
    IF found IS NULL THEN
      SELECT position_code INTO found FROM positions
      WHERE lower(position_name) = lower(c.name) OR lower(position_name) = ANY (c.aliases)
      ORDER BY (position_status = 'Active') DESC, position_code LIMIT 1;
    END IF;
    IF found IS NULL THEN
      SELECT greatest(110, coalesce(max(substring(position_code FROM 3)::int), 0) + 1) INTO next_no
      FROM positions WHERE position_code ~ '^PS[0-9]{2,4}$';
      found := 'PS' || next_no;
      INSERT INTO positions (position_code, position_name, position_acronym, position_status, default_department_code,
                             default_role_code, hierarchy_level, display_order, metadata, created_at, updated_at)
      VALUES (found, c.name, '', 'Active', (SELECT department_code FROM departments WHERE department_acronym = c.dept LIMIT 1),
              c.role, c.level, 0, '{}'::jsonb, now(), now());
      RAISE NOTICE 'new position % %', found, c.name;
    END IF;
    UPDATE positions SET position_status = 'Active' WHERE position_code = found AND position_status <> 'Active';
    IF c.tier IS NOT NULL THEN
      UPDATE positions SET metadata = metadata || jsonb_build_object('leadership_tier', c.tier, 'leadership_order', c.ord)
      WHERE position_code = found AND NOT (metadata ? 'leadership_tier');
    END IF;
    UPDATE canon_pos SET code = found WHERE key = c.key;
  END LOOP;
END $$;

UPDATE stg s SET position_code = c.code, role_code = c.role,
  department_code = (SELECT department_code FROM departments d WHERE d.department_acronym = coalesce(c.dept, s.section_dept) LIMIT 1)
FROM canon_pos c WHERE c.key = s.canon;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM stg WHERE department_code IS NULL) THEN
    RAISE EXCEPTION 'Department missing for: %. Run migration 042 first.', (SELECT string_agg(first || ' ' || last, ', ') FROM stg WHERE department_code IS NULL);
  END IF;
END $$;

-- Match existing accounts. Board members and test accounts are never touched.
CREATE TEMP TABLE acc_keys ON COMMIT DROP AS
SELECT a.user_id, lower(a.email::text) AS email,
  array_to_string(ARRAY(SELECT t FROM regexp_split_to_table(trim(regexp_replace(
     translate(lower(a.firstname || ' ' || a.lastname), 'àáâäãèéêëìíîïòóôöõùúûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z ]', ' ', 'g')), '\s+') t ORDER BY t), ' ') AS name_key,
  array_to_string(ARRAY(SELECT ch FROM regexp_split_to_table(regexp_replace(
     translate(lower(a.firstname || a.lastname), 'àáâäãèéêëìíîïòóôöõùúûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z]', '', 'g'), '') ch ORDER BY ch), '') AS letters_key
FROM accounts a
WHERE a.role_code <> 'R07' AND coalesce(a.department_code, '') NOT IN (SELECT department_code FROM departments WHERE department_acronym = 'BRD')
  AND a.username NOT LIKE 'test\_%' AND a.username NOT LIKE 'e2e%';

UPDATE stg s SET user_id = k.user_id, match_by = 'email' FROM acc_keys k WHERE k.email = s.email;
UPDATE stg s SET user_id = k.user_id, match_by = 'name'
FROM acc_keys k WHERE s.user_id IS NULL AND k.name_key = s.name_key
  AND (SELECT count(*) FROM acc_keys k2 WHERE k2.name_key = s.name_key) = 1
  AND NOT EXISTS (SELECT 1 FROM stg o WHERE o.user_id = k.user_id);
UPDATE stg s SET user_id = k.user_id, match_by = 'spelling'
FROM acc_keys k WHERE s.user_id IS NULL AND k.letters_key = s.letters_key
  AND (SELECT count(*) FROM acc_keys k2 WHERE k2.letters_key = s.letters_key) = 1
  AND NOT EXISTS (SELECT 1 FROM stg o WHERE o.user_id = k.user_id);

-- New accounts need a mobile number (database rule): those without one are left out this time, everyone else goes in.
\echo '=== Not created this time (new, no valid mobile number; add it to staff-extra.csv and run again) ==='
SELECT first || ' ' || last AS person, email FROM stg WHERE user_id IS NULL AND phone IS NULL ORDER BY 1;
DELETE FROM stg WHERE user_id IS NULL AND phone IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM stg s JOIN accounts a ON lower(a.email::text) = s.email WHERE s.user_id IS NULL) THEN
    RAISE EXCEPTION 'Email already used by another account: %', (SELECT string_agg(s.first || ' ' || s.last || ' <' || s.email || '>', ', ')
      FROM stg s JOIN accounts a ON lower(a.email::text) = s.email WHERE s.user_id IS NULL);
  END IF;
END $$;

-- Usernames for new accounts: firstname.lastname, made unique.
CREATE TEMP TABLE new_users ON COMMIT DROP AS
SELECT s.row_no, regexp_replace(translate(lower(replace(s.first, ' ', '') || '.' || replace(s.last, ' ', '')),
       'àáâäãèéêëìíîïòóôöõùúûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z.]', '', 'g') AS base
FROM stg s WHERE s.user_id IS NULL;

WITH ins AS (
  INSERT INTO accounts (username, firstname, lastname, gender, telephone, email, position_code, role_code, department_code,
                        status, password_hash, must_change_password, join_date, is_public_visible, preferred_locale, metadata)
  SELECT CASE WHEN EXISTS (SELECT 1 FROM accounts a WHERE a.username = n.base) THEN n.base || s.row_no ELSE n.base END,
         s.first, s.last, s.gender, s.phone,
         s.email,
         s.position_code, s.role_code, s.department_code, 'active', s.password_hash, true, s.join_date, s.public, 'en',
         jsonb_build_object('source', 'hr_staff_list_2026_10_19')
  FROM stg s JOIN new_users n ON n.row_no = s.row_no
  RETURNING user_id, firstname, lastname, telephone
)
UPDATE stg s SET user_id = ins.user_id, is_new = true, match_by = 'new'
FROM ins WHERE s.user_id IS NULL AND ins.firstname = s.first AND ins.lastname = s.last AND ins.telephone = s.phone;

-- Keep the current open position record to compare before updating.
CREATE TEMP TABLE before_pos ON COMMIT DROP AS
SELECT s.user_id, a.position_code AS old_position, a.department_code AS old_department, a.role_code AS old_role,
       (SELECT hierarchy_level FROM positions p WHERE p.position_code = a.position_code) AS old_level
FROM stg s JOIN accounts a ON a.user_id = s.user_id;

-- Update matched people with the HR list values. Roles of existing accounts are kept (access is managed in Access control).
UPDATE accounts a SET
  firstname = s.first, lastname = s.last, gender = s.gender,
  telephone = coalesce(s.phone, a.telephone),
  email = CASE
            WHEN s.email LIKE '%@psf.org.rw' AND NOT EXISTS (SELECT 1 FROM accounts o WHERE lower(o.email::text) = s.email AND o.user_id <> a.user_id) THEN s.email
            WHEN a.email::text LIKE '%@psf.org.rw' THEN a.email
            WHEN s.email <> '' AND NOT EXISTS (SELECT 1 FROM accounts o WHERE lower(o.email::text) = s.email AND o.user_id <> a.user_id) THEN s.email
            ELSE a.email END,
  position_code = s.position_code, department_code = s.department_code,
  join_date = coalesce(s.join_date, a.join_date), status = 'active',
  work_location = s.work_location, work_province = s.province, work_district = s.district,
  metadata = CASE WHEN s.title_override IS NULL THEN a.metadata - 'title_override' - 'hr_review'
                  ELSE (a.metadata - 'hr_review') || jsonb_build_object('title_override', s.title_override) END
FROM stg s WHERE a.user_id = s.user_id AND NOT s.is_new;

UPDATE accounts a SET work_location = s.work_location, work_province = s.province, work_district = s.district,
  metadata = CASE WHEN s.title_override IS NULL THEN a.metadata ELSE a.metadata || jsonb_build_object('title_override', s.title_override) END
FROM stg s WHERE a.user_id = s.user_id AND s.is_new;

-- Employment history: a hire record for people without one, a new record when the seat or department changed.
INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, change_reason, notes, created_by_user_id)
SELECT s.user_id, s.position_code, s.department_code, a.role_code, coalesce(s.join_date, current_date), 'hired', 'Joined PSF', NULL
FROM stg s JOIN accounts a ON a.user_id = s.user_id
WHERE NOT EXISTS (SELECT 1 FROM employment_timeline t WHERE t.user_id = s.user_id AND t.ended_at IS NULL);

CREATE TEMP TABLE moved ON COMMIT DROP AS
SELECT s.user_id, t.timeline_id, s.position_code, s.department_code, a.role_code, b.old_level,
       (SELECT hierarchy_level FROM positions p WHERE p.position_code = s.position_code) AS new_level
FROM stg s JOIN accounts a ON a.user_id = s.user_id JOIN before_pos b ON b.user_id = s.user_id
JOIN LATERAL (SELECT * FROM employment_timeline t WHERE t.user_id = s.user_id AND t.ended_at IS NULL
              ORDER BY t.started_at DESC, t.timeline_id DESC LIMIT 1) t ON true
WHERE t.position_code <> s.position_code OR t.department_code <> s.department_code;

UPDATE employment_timeline t SET ended_at = greatest(t.started_at, current_date)
FROM moved m WHERE t.user_id = m.user_id AND t.ended_at IS NULL;

INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, change_reason, notes, created_by_user_id)
SELECT m.user_id, m.position_code, m.department_code, m.role_code, current_date,
       CASE WHEN m.new_level < coalesce(m.old_level, 99) THEN 'promotion' ELSE 'transfer' END,
       'Updated from the HR staff list of {list_date}', NULL
FROM moved m;

-- Personal record: identity number, private email.
INSERT INTO accounts_info (account_id) SELECT s.user_id FROM stg s
WHERE NOT EXISTS (SELECT 1 FROM accounts_info i WHERE i.account_id = s.user_id);

UPDATE accounts_info i SET
  nid_number = CASE WHEN s.nid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM accounts_info o WHERE o.nid_number = s.nid AND o.account_id <> i.account_id)
                    THEN s.nid ELSE i.nid_number END,
  passport_number = coalesce(s.passport, i.passport_number),
  private_email = coalesce(nullif(s.private_email, ''), i.private_email)
FROM stg s WHERE i.account_id = s.user_id;

-- Education, only for people who have none recorded yet.
INSERT INTO staff_education (user_id, level, field_of_study, institution, status)
SELECT s.user_id, e->>0, e->>1, 'Not recorded', e->>2
FROM stg s CROSS JOIN LATERAL jsonb_array_elements(s.education) e
WHERE NOT EXISTS (SELECT 1 FROM staff_education x WHERE x.user_id = s.user_id);

-- Supervisors: district managers report to their regional manager, regional managers to Provinces & Districts Coordination.
UPDATE accounts a SET reports_to_user_id = sup.user_id
FROM stg s JOIN LATERAL (
  SELECT b.user_id FROM accounts b
  WHERE b.status = 'active' AND b.user_id <> s.user_id AND b.position_code = (
    CASE WHEN s.canon LIKE 'dm\_%' THEN (SELECT code FROM canon_pos WHERE key = 'rm_' || lower(s.province))
         WHEN s.canon LIKE 'rm\_%' THEN (SELECT code FROM canon_pos WHERE key = 'hprov') END)
  ORDER BY b.join_date DESC NULLS LAST LIMIT 1) sup ON true
WHERE a.user_id = s.user_id AND (s.canon LIKE 'dm\_%' OR s.canon LIKE 'rm\_%');

-- Monitoring & Evaluation edits report templates for every department.
INSERT INTO user_privileges (user_id, privilege_id, effect, scope, reason)
SELECT s.user_id, p.privilege_id, 'grant', 'all', 'Head of Monitoring and Evaluation manages report templates'
FROM stg s JOIN privileges p ON p.privilege_name = 'report_template_manage'
WHERE s.canon = 'hme' AND NOT EXISTS (SELECT 1 FROM user_privileges u WHERE u.user_id = s.user_id AND u.privilege_id = p.privilege_id AND u.revoked_at IS NULL);

-- Staff in the database but not in the list: hidden from the website, kept for HR to decide.
CREATE TEMP TABLE not_listed ON COMMIT DROP AS
SELECT a.user_id, a.full_name, a.email::text AS email, p.position_name, a.status
FROM accounts a JOIN acc_keys k ON k.user_id = a.user_id LEFT JOIN positions p ON p.position_code = a.position_code
WHERE a.status = 'active' AND NOT EXISTS (SELECT 1 FROM stg s WHERE s.user_id = a.user_id)
;
UPDATE accounts a SET is_public_visible = false,
  metadata = a.metadata || jsonb_build_object('hr_review', 'Not in the HR staff list of {list_date}')
FROM not_listed n WHERE a.user_id = n.user_id;

-- Report
\echo
\echo '=== Staff list rows and how each was matched ==='
SELECT s.row_no AS "#", s.first || ' ' || s.last AS name, s.match_by AS matched_by, a.username, s.position_code AS pos,
       p.position_name, s.department_code AS dept, coalesce(s.title_override, '') AS title
FROM stg s JOIN accounts a ON a.user_id = s.user_id JOIN positions p ON p.position_code = s.position_code ORDER BY s.row_no;
\echo '=== Seat or department changed (new history record) ==='
SELECT a.full_name, b.old_position || ' → ' || m.position_code AS position, b.old_department || ' → ' || m.department_code AS department
FROM moved m JOIN accounts a ON a.user_id = m.user_id JOIN before_pos b ON b.user_id = m.user_id ORDER BY 1;
\echo '=== In the database, not in the list: hidden from the website, HR to decide (resign / keep) ==='
SELECT user_id, full_name, email, position_name FROM not_listed ORDER BY full_name;
\echo '=== Totals ==='
SELECT count(*) FILTER (WHERE NOT is_new) AS updated, count(*) FILTER (WHERE is_new) AS created,
       (SELECT count(*) FROM not_listed) AS hidden_not_listed FROM stg;

\if :apply
COMMIT;
\echo 'Saved.'
\else
ROLLBACK;
\echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
"""


def build_sql(people: list[Person]) -> str:
    out = [SQL_HEAD.format(today=date.today().isoformat(), list_date=LIST_DATE.strftime("%d %b %Y"))]
    used = sorted({p.canon for p in people} | {"hprov", "hme"} | {k for k in CANON if k.startswith("rm_")})
    rows = []
    for key in used:
        c = CANON[key]
        aliases = "ARRAY[" + ",".join(q(a) for a in (c.name.lower(), *c.aliases)) + "]::text[]"
        rows.append(f"({q(key)},{q(c.name)},{q(c.code)},{aliases},{q(c.tier)},{q(c.order)},{q(c.level)},{q(c.role)},{q(c.dept)},NULL)")
    out.append("INSERT INTO canon_pos VALUES\n  " + ",\n  ".join(rows) + ";\n")
    hashed = unusable_hash()
    rows = []
    for i, p in enumerate(people, 1):
        c = CANON[p.canon]
        location = "PSF Head Office, Kicukiro" if p.area.lower().startswith("kicukiro") else p.area
        edu = json.dumps([list(e) for e in education(p.study)], ensure_ascii=False)
        rows.append("(" + ",".join([
            q(i), q(p.first), q(p.last), q(name_key(p.first, p.last)), q(letters_key(p.first, p.last)), q(p.email),
            q(p.private_email), q(p.phone), q(p.gender), q(p.nid), q(p.passport), q(p.join_date), q(SECTION_DEPT[p.section]),
            q(p.canon), q(p.title_override or c.title_override), q(c.public), q(location[:120]), q(p.province),
            q(p.district), q(edu) + "::jsonb", q(hashed),
        ]) + ")")
    out.append("INSERT INTO stg (row_no, first, last, name_key, letters_key, email, private_email, phone, gender, nid, passport, join_date,"
               " section_dept, canon, title_override, public, work_location, province, district, education, password_hash) VALUES\n  "
               + ",\n  ".join(rows) + ";\n")
    out.append(SQL_BODY.replace("{list_date}", LIST_DATE.strftime("%d %b %Y")))
    return "\n".join(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--xlsx", type=Path, required=True)
    ap.add_argument("--extra", type=Path, help="CSV for people not in the xlsx (new CEO, Deputy CEO) and acting titles")
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    people, problems = load_sheet(a.xlsx.expanduser())
    skipped: list[str] = []
    problems += apply_extra(people, a.extra.expanduser() if a.extra else None, skipped)
    if problems:
        print("Nothing written. Fix these first:")
        for line in problems:
            print("  - " + line)
        sys.exit(1)
    out = a.out.expanduser()
    out.write_text(build_sql(people), encoding="utf-8")
    out.chmod(0o600)
    print(f"{len(people)} people → {out}")
    if skipped:
        print("\nNot imported (fill these in and run the importer again; existing people are matched, not duplicated):")
        for line in skipped:
            print("  - " + line)
    flagged = [p for p in people if p.notes]
    if flagged:
        print("\nCheck these with HR (the rest of each row is imported):")
        for p in flagged:
            print(f"  - {p.first} {p.last}: " + "; ".join(p.notes))


if __name__ == "__main__":
    main()
