"use client";
import { useLookups } from "@/lib/lookups/useLookups";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { navigationSections, filterSections } from "@/lib/dashboard/navigation";

function userInitials(user) {
  if (!user) return "?";
  const f = (user.firstname || "")[0] || "";
  const l = (user.lastname || "")[0] || "";
  return (f + l).toUpperCase() || "?";
}

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const sections = filterSections(navigationSections, user);
  const { roleName, departmentName } = useLookups();

  return (
    <>
      <div
        className={`psf-sidebar__backdrop ${isOpen ? "psf-sidebar__backdrop--open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`psf-sidebar ${isOpen ? "psf-sidebar--open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="psf-sidebar__brand">
          <span className="psf-sidebar__brand-mark">PSF</span>
          <span className="psf-sidebar__brand-sub">Accounts</span>
        </div>

        {user && (
          <div className="psf-sidebar__user">
            <div className="psf-sidebar__avatar" aria-hidden="true">
              {userInitials(user)}
            </div>
            <div className="psf-sidebar__user-meta">
              <div className="psf-sidebar__user-name">{user.full_name}</div>
              <div className="psf-sidebar__user-role">
                {roleName(user.role_code)} ·{" "}
                {departmentName(user.department_code)}
              </div>
            </div>
          </div>
        )}

        <nav className="psf-sidebar__nav" aria-label="Sections">
          {sections.map((section, si) => (
            <div
              key={section.title || `section-${si}`}
              className="psf-sidebar__section"
            >
              <div className="psf-sidebar__section-title">{section.title}</div>
              <ul className="psf-sidebar__list">
                {section.items.map((item, ii) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(item.href + "/");
                  return (
                    <li key={item.href || `${section.title}-${ii}`}>
                      <Link
                        href={item.href}
                        className={`psf-sidebar__link ${isActive ? "psf-sidebar__link--active" : ""}`}
                        onClick={onClose}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="psf-sidebar__footer">
          <button
            type="button"
            className="psf-sidebar__signout"
            onClick={logout}
          >
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
