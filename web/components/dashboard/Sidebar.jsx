"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { matchItem, useMenu } from "@/lib/dashboard/menu";
import { Photo } from "@/components/ui/kit";
import Icon from "@/components/ui/Icon";

export default function Sidebar({ isOpen, onClose, onExpand }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { groups, flat } = useMenu();
  const active = matchItem(flat, pathname);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (active) setOpen(active.groupKey);
  }, [active?.groupKey]);

  const toggle = (key) => {
    onExpand?.();
    setOpen((cur) => (cur === key ? null : key));
  };

  return (
    <>
      <div className={`psf-sidebar__backdrop ${isOpen ? "psf-sidebar__backdrop--open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`psf-sidebar ${isOpen ? "psf-sidebar--open" : ""}`} aria-label="Main menu">
        <Link href="/dashboard" className="psf-sidebar__brand" onClick={onClose}>
          <span className="psf-sidebar__logo"><img loading="lazy" decoding="async" src="/logo/logo-icon.png" alt="" /></span>
          <span className="psf-sidebar__brand-text"><strong>PSF Accounts</strong><span>Private Sector Federation</span></span>
        </Link>

        <nav className="psf-sidebar__nav">
          {groups.map((g) => {
            const isOpenGroup = open === g.key;
            const isActive = active?.groupKey === g.key;
            return (
              <div key={g.key} className={`psf-nav-group ${isOpenGroup ? "psf-nav-group--open" : ""} ${isActive ? "psf-nav-group--active" : ""}`}>
                <button type="button" className="psf-nav-group__btn" onClick={() => toggle(g.key)} aria-expanded={isOpenGroup} title={g.label}>
                  <Icon name={g.icon} className="psf-nav-group__icon" />
                  <span className="psf-nav-group__label">{g.label}</span>
                  <Icon name="chevron" className="psf-nav-group__chev" />
                </button>
                <div className="psf-nav-group__items">
                  <div className="psf-nav-group__inner">
                    {g.items.map((i) => (
                      <Link key={i.key} href={i.href} onClick={onClose} aria-current={active?.key === i.key ? "page" : undefined}
                        className={`psf-nav-link ${active?.key === i.key ? "psf-nav-link--active" : ""}`}>
                        {i.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {user && (
          <div className="psf-sidebar__me">
            <span className="psf-avatar">
              <Photo src={user.profile_photo_path} name={user.full_name} />
            </span>
            <span className="psf-sidebar__me-text">
              <strong>{user.full_name}</strong>
              <span>{user.staff_code || user.email}</span>
            </span>
            <button type="button" className="psf-sidebar__signout" onClick={logout} title="Sign out" aria-label="Sign out">
              <Icon name="logout" size={17} />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
