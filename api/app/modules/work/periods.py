from calendar import monthrange
from datetime import date, timedelta

LABEL = {"weekly": "Weekly", "monthly": "Monthly", "quarterly": "Quarterly", "yearly": "Annual"}

# Longest window a report of each type may cover when the dates are chosen by hand.
MAX_DAYS = {"weekly": 14, "monthly": 45, "quarterly": 100, "yearly": 372}


def period_window(kind: str, anchor: date) -> tuple[date, date]:
    """Standard calendar window: Monday–Sunday, calendar month, calendar quarter, January–December."""
    if kind == "weekly":
        start = anchor - timedelta(days=anchor.weekday())
        return start, start + timedelta(days=6)
    if kind == "monthly":
        return anchor.replace(day=1), anchor.replace(day=monthrange(anchor.year, anchor.month)[1])
    if kind == "quarterly":
        m = 3 * ((anchor.month - 1) // 3) + 1
        end_m = m + 2
        return date(anchor.year, m, 1), date(anchor.year, end_m, monthrange(anchor.year, end_m)[1])
    if kind == "yearly":
        return date(anchor.year, 1, 1), date(anchor.year, 12, 31)
    raise ValueError(kind)


def custom_window(kind: str, start: date, end: date) -> tuple[date, date]:
    """Window chosen by the staff member (e.g. a quarter that follows a project calendar)."""
    if end < start:
        raise ValueError("The end date must be on or after the start date")
    if (end - start).days + 1 > MAX_DAYS[kind]:
        raise ValueError(f"A {LABEL[kind].lower()} report can cover at most {MAX_DAYS[kind]} days")
    return start, end


def is_standard(kind: str, start: date, end: date) -> bool:
    return period_window(kind, start) == (start, end)


def _span(start: date, end: date) -> str:
    if start.year == end.year:
        return f"{start:%d %b} – {end:%d %b %Y}"
    return f"{start:%d %b %Y} – {end:%d %b %Y}"


def period_title(kind: str, start: date, end: date) -> str:
    if kind == "weekly":
        return f"Weekly report, {_span(start, end)}"
    if not is_standard(kind, start, end):
        return f"{LABEL[kind]} report, {_span(start, end)}"
    if kind == "monthly":
        return f"Monthly report, {start:%B %Y}"
    if kind == "quarterly":
        return f"Quarterly report, Q{(start.month - 1) // 3 + 1} {start.year}"
    return f"Annual report, {start.year}"
