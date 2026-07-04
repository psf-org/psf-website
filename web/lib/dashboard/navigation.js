export const navigationSections = [
  {
    title: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard" },
      { label: "My Profile", href: "/dashboard/profile" },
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
    title: "Content",
    items: [
      {
        label: "Articles",
        href: "/dashboard/content/articles",
        requires: { privilegeAny: ["post_create", "post_edit"] },
      },
      {
        label: "Newsletters",
        href: "/dashboard/content/newsletters",
        requires: { privilegeAny: ["post_create", "post_edit"] },
      },
      {
        label: "Banners & Carousel",
        href: "/dashboard/content/banners",
        requires: { privilege: "post_create" },
      },
      {
        label: "Events & Calendar",
        href: "/dashboard/content/events",
        requires: { privilegeAny: ["post_create", "post_edit"] },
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
        label: "Top-bar announcements",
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
    title: "Communication",
    items: [
      {
        label: "Inbox",
        href: "/dashboard/inbox",
        requires: { privilege: "inbox_manage" },
      },
      {
        label: "SMS Campaigns",
        href: "/dashboard/sms",
        requires: { privilege: "sms_send" },
      },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Trade Missions", href: "/dashboard/trade-missions" },
      {
        label: "Audit Logs",
        href: "/dashboard/audit",
        requires: { privilege: "log_view" },
      },
      {
        label: "Super Admin",
        href: "/dashboard/admin",
        requires: { role: "R01" },
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Roles & Privileges",
        href: "/dashboard/admin/roles",
        requires: { privilege: "role_manage" },
      },
    ],
  },

  {
    group: "Analytics",
    privilege: "analytics_view",
    items: [
      {
        label: "Page views",
        href: "/dashboard/analytics/views",
        icon: "BarChart3",
      },
    ],
  },
];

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
      items: s.items.filter((i) => isItemVisible(i, user)),
    }))
    .filter((s) => s.items.length > 0);
}
