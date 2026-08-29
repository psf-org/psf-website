"""Human-readable labels for employment timeline entries."""

REASON_LABELS = {
    "hired": "Joined PSF",
    "promotion": "Promoted",
    "transfer": "Transferred",
    "demotion": "Role change",
    "rotation": "Rotated",
    "contract_end": "Contract ended",
    "retirement": "Retired",
    "termination": "Left PSF",
    "resignation": "Resigned",
    "other": "Assignment updated",
}


def reason_label(reason: str | None) -> str:
    if not reason:
        return "Assignment updated"
    return REASON_LABELS.get(reason, reason.replace("_", " ").title())


def friendly_note(reason: str | None, position_name: str | None = None) -> str:
    """Clean, public-safe note — never contains internal IDs."""
    label = reason_label(reason)
    if position_name:
        if reason == "hired":
            return f"Joined as {position_name}"
        if reason == "promotion":
            return f"Promoted to {position_name}"
        if reason == "transfer":
            return f"Moved to {position_name}"
        return f"{label} — {position_name}"
    return label
