"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { useLookups } from "@/lib/lookups/useLookups";
import { navigationSections } from "@/lib/dashboard/navigation";

function resolveBreadcrumb(pathname) {
  if (pathname === "/dashboard") return ["Overview"];

  for (const section of navigationSections) {
    for (const item of section.items) {
      if (pathname === item.href) return [section.title, item.label];
      if (pathname.startsWith(item.href + "/")) {
        const rest = pathname.slice(item.href.length + 1).split("/")[0];
        return [section.title, item.label, decodeURIComponent(rest)];
      }
    }
  }
  return ["Dashboard"];
}

export default function Topbar({ onMenuClick }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { roleName, departmentName } = useLookups();
  const crumbs = resolveBreadcrumb(pathname);

  return (
    <header className="psf-topbar">
      <button
        type="button"
        className="psf-topbar__menu-btn"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
      >
        <span aria-hidden="true">≡</span>
      </button>

      <nav className="psf-topbar__breadcrumbs" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <span key={i} className="psf-topbar__crumb">
            {i > 0 && (
              <span className="psf-topbar__separator" aria-hidden="true">
                /
              </span>
            )}
            <span
              className={
                i === crumbs.length - 1 ? "psf-topbar__crumb--current" : ""
              }
            >
              {c}
            </span>
          </span>
        ))}
      </nav>

      <div className="psf-topbar__user">
        {user && (
          <div className="psf-topbar__user-text">
            <div className="psf-topbar__user-name">{user.firstname}</div>
            <div className="psf-topbar__user-role" title={user.role_code}>
              {roleName(user.role_code)}
              {user.department_code &&
                ` · ${departmentName(user.department_code)}`}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
