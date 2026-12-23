"""Single menu registry for accounts.psf.org.rw. An item shows when the user holds any privilege in `any`
(empty = every signed-in staff member) and the item is not hidden for the user's primary role."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Item:
    key: str
    label: str
    href: str
    any: tuple[str, ...] = ()
    role: str | None = None


@dataclass(frozen=True)
class Group:
    key: str
    label: str
    icon: str
    items: tuple[Item, ...] = field(default_factory=tuple)


CONTENT = ("post_create", "post_edit")

# Order here is the order in the sidebar. Item keys are stored in role_menus (hidden items): never rename a key,
# move it to another group instead.
REGISTRY: tuple[Group, ...] = (
    Group("me", "My space", "home", (
        Item("me.overview", "Overview", "/dashboard"),
        Item("me.profile", "My profile", "/dashboard/profile"),
        Item("me.idcard", "My employee card", "/dashboard/me/id-card"),
        Item("me.card", "My business card", "/dashboard/me/card"),
    )),
    Group("work", "Work & reports", "clipboard", (
        Item("work.log", "My work log", "/dashboard/work"),
        Item("work.reports", "My reports", "/dashboard/work/reports"),
        Item("work.review", "Team reports", "/dashboard/work/review", ("report_review",)),
        Item("work.templates", "Report templates", "/dashboard/work/templates", ("report_review", "report_template_manage")),
        Item("work.convert", "Convert to PDF", "/dashboard/tools/convert"),
        Item("work.guide", "Staff guide", "/dashboard/help"),
    )),
    Group("content", "Website content", "file", (
        Item("content.articles", "News & articles", "/dashboard/content/articles", CONTENT),
        Item("content.events", "Events", "/dashboard/content/events", CONTENT),
        Item("content.stories", "Success stories", "/dashboard/content/stories", ("story_manage",)),
        Item("content.newsletters", "Newsletters", "/dashboard/content/newsletters", CONTENT),
        Item("content.highlights", "Highlights (reels)", "/dashboard/content/highlights", ("post_edit",)),
        Item("content.galleries", "Gallery", "/dashboard/content/galleries", ("post_create",)),
        Item("content.banners", "Banners & adverts", "/dashboard/content/banners", ("post_create", "banner_manage")),
        Item("content.announcements", "Top bar announcements", "/dashboard/content/announcements", ("announcement_manage",)),
        Item("content.posters", "Poster studio", "/dashboard/content/posters", ("post_create",)),
        Item("content.partners", "Partners", "/dashboard/content/partners", ("post_create",)),
        Item("content.clusters", "Clusters", "/dashboard/content/clusters", ("cluster_manage",)),
    )),
    Group("programs", "Programs", "briefcase", (
        Item("engage.missions", "Trade missions", "/dashboard/trade-missions", ("trade_mission_manage",)),
        Item("engage.connect", "Business connect", "/dashboard/connect", ("appointment_view",)),
        Item("engage.connect_profiles", "Connect profiles", "/dashboard/connect/profiles", ("appointment_view",)),
        Item("engage.connect_meetings", "Connect meetings", "/dashboard/connect/meetings", ("appointment_view",)),
        Item("engage.connect_venues", "Connect venues", "/dashboard/connect/venues", ("appointment_manage",)),
    )),
    Group("engage", "Messages", "message", (
        Item("engage.inbox", "Inbox & feedback", "/dashboard/inbox", ("inbox_manage",)),
        Item("engage.feedback", "Assistant questions", "/dashboard/ai-inquiries", ("inbox_manage",)),
        Item("engage.expo_feedback", "Event feedback", "/dashboard/expo-feedback", ("event_feedback_view",)),
        Item("engage.ai_memory", "AI assistant memory", "/dashboard/ai-memory", ("ai_knowledge_manage", "inbox_manage")),
        Item("engage.sms", "SMS campaigns", "/dashboard/sms", ("sms_send",)),
    )),
    Group("people", "People & HR", "users", (
        Item("people.staff", "Staff", "/dashboard/staff", ("user_manage",)),
        Item("people.hr", "HR insights", "/dashboard/hr", ("hr_insights",)),
        Item("people.cards", "Employment cards", "/dashboard/hr/cards", ("card_manage",)),
        Item("people.departments", "Departments", "/dashboard/departments", ("position_manage",)),
        Item("people.positions", "Positions", "/dashboard/positions", ("position_manage",)),
    )),
    Group("insights", "Insights", "chart", (
        Item("insights.views", "Page views", "/dashboard/analytics/views", ("report_generate", "analytics_view")),
        Item("insights.audit", "Audit log", "/dashboard/audit", ("log_view",)),
    )),
    Group("system", "Security & system", "shield", (
        Item("system.health", "System & security", "/dashboard/system", ("system_monitor",)),
        Item("system.access", "Access control", "/dashboard/admin/access", ("access_manage",)),
        Item("system.roles", "Roles & privileges", "/dashboard/admin/roles", ("role_manage",)),
        Item("system.console", "Admin console", "/dashboard/admin", (), "R01"),
        Item("system.rollout", "Menu rollout", "/dashboard/admin/rollout", (), "R01"),
    )),
)

ITEMS = {i.key: i for g in REGISTRY for i in g.items}


def allowed(item: Item, privileges: set[str], role_code: str) -> bool:
    if item.role and role_code != item.role:
        return False
    return not item.any or bool(privileges & set(item.any))


def build_menu(*, privileges: set[str], extra: set[str], role_code: str, hidden: set[str],
               preview: set[str] | frozenset = frozenset()) -> list[dict]:
    """preview = item keys this user may not see yet (pages still in preview, see PREVIEW_MENU_ITEMS)."""
    out = []
    for g in REGISTRY:
        items = []
        for i in g.items:
            if i.key in preview or not allowed(i, privileges, role_code):
                continue
            if i.key in hidden and not (i.any and extra & set(i.any)):
                continue
            items.append({"key": i.key, "label": i.label, "href": i.href})
        if items:
            out.append({"key": g.key, "label": g.label, "icon": g.icon, "items": items})
    return out


def preview_blocked(username: str | None, items: list[str], users: list[str]) -> set[str]:
    """Item keys hidden from this user because they are in preview (everyone outside PREVIEW_USERS)."""
    if (username or "").lower() in {u.lower() for u in users}:
        return set()
    return {k for k in items if k in ITEMS}
