// Navigation config for the accounts dashboard.
// Sections render only if at least one item is visible to the user.
// Gating: requires: { privilege | privilegeAny | role | roleAny }.
// Roles: R01 super_admin, R02 admin_limited, R05 finance_manager,
// R06 executive_level, R08 senior_manager, R10 ceo_office, R37 finance_officer, etc.

export const navigationSections = [
  {
    title: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard" },
      { label: "My profile", href: "/dashboard/profile" },
    ],
  },

  {
    title: "Content",
    items: [
      {
        label: "Articles",
        href: "/dashboard/content/articles",
        requires: { privilegeAny: ["post_create", "post_edit"] },
      },
      {
        label: "Events",
        href: "/dashboard/content/events",
        requires: { privilegeAny: ["post_create", "post_edit"] },
      },
      {
        label: "Banners",
        href: "/dashboard/content/banners",
        requires: { privilege: "post_create" },
      },
      {
        label: "Gallery",
        href: "/dashboard/content/galleries",
        requires: { privilege: "post_create" },
      },
      {
        label: "Partners",
        href: "/dashboard/content/partners",
        requires: { privilege: "post_create" },
      },
      {
        label: "Newsletters",
        href: "/dashboard/content/newsletters",
        requires: { privilegeAny: ["post_create", "post_edit"] },
      },
      {
        label: "Announcements",
        href: "/dashboard/content/announcements",
        requires: { privilege: "announcement_manage" },
      },
      {
        label: "Clusters",
        href: "/dashboard/content/clusters",
        requires: { privilege: "cluster_manage" },
      },
    ],
  },

  {
    title: "Programs",
    items: [
      {
        label: "Trade missions",
        href: "/dashboard/trade-missions",
        requires: { privilege: "trade_mission_manage" },
      },
    ],
  },

  {
    title: "Business Connect",
    items: [
      {
        label: "Overview & requests",
        href: "/dashboard/connect",
        requires: { privilege: "appointment_view" },
      },
      {
        label: "Business profiles",
        href: "/dashboard/connect/profiles",
        requires: { privilege: "appointment_view" },
      },
      {
        label: "Meetings",
        href: "/dashboard/connect/meetings",
        requires: { privilege: "appointment_view" },
      },
      {
        label: "Venues",
        href: "/dashboard/connect/venues",
        requires: { privilege: "appointment_manage" },
      },
    ],
  },

  {
    title: "Messages",
    items: [
      {
        label: "Inbox",
        href: "/dashboard/inbox",
        requires: { privilege: "inbox_manage" },
      },
      {
        label: "Feedback & Questions",
        href: "/dashboard/ai-inquiries",
        requires: { privilege: "inbox_manage" },
      },
      {
        label: "SMS",
        href: "/dashboard/sms",
        requires: { privilege: "sms_send" },
      },
    ],
  },

  {
    title: "People",
    items: [
      {
        label: "Staff",
        href: "/dashboard/staff",
        requires: { privilege: "user_manage" },
      },
      {
        label: "Departments",
        href: "/dashboard/departments",
        requires: { privilege: "position_manage" },
      },
      {
        label: "Positions",
        href: "/dashboard/positions",
        requires: { privilege: "position_manage" },
      },
    ],
  },

  {
    title: "Insights",
    items: [
      {
        label: "Page views",
        href: "/dashboard/analytics/views",
        requires: { privilege: "report_generate" },
      },
      {
        label: "Audit logs",
        href: "/dashboard/audit",
        requires: { privilege: "log_view" },
      },
    ],
  },

  {
    title: "System",
    items: [
      {
        label: "Roles & privileges",
        href: "/dashboard/admin/roles",
        requires: { privilege: "role_manage" },
      },
      {
        label: "Admin console",
        href: "/dashboard/admin",
        requires: { role: "R01" },
      },
    ],
  },
];

// ---- Keep these two exports. Sidebar.jsx imports filterSections directly. ----

export function isItemVisible(item, user) {
  if (!item.requires) return true;
  if (!user) return false;

  const { privilege, privilegeAny, role, roleAny } = item.requires;
  const privs = user.privileges || [];
  const userRole = user.role_code;

  if (privilege && !privs.includes(privilege)) return false;
  if (privilegeAny && !privilegeAny.some((p) => privs.includes(p)))
    return false;
  if (role && userRole !== role) return false;
  if (roleAny && !roleAny.includes(userRole)) return false;

  return true;
}

export function filterSections(sections, user) {
  return sections
    .map((s) => ({
      ...s,
      items: (s.items || []).filter((i) => isItemVisible(i, user)),
    }))
    .filter((s) => s.title && s.items.length > 0);
}
