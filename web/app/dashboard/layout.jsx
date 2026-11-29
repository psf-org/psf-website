"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { MenuProvider } from "@/lib/dashboard/menu";
import Sidebar from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import { RwFieldsScope } from "@/components/forms/RwFields";

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [rail, setRail] = useState(false);

  useEffect(() => {
    try {
      setRail(localStorage.getItem("psf-rail") === "1");
    } catch {}
  }, []);

  useEffect(() => {
    if (!isLoading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!isLoading && user?.must_change_password) router.replace("/login/change-password");
  }, [isLoading, user, router, pathname]);

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const toggleRail = () => {
    setRail((r) => {
      try {
        localStorage.setItem("psf-rail", r ? "0" : "1");
      } catch {}
      return !r;
    });
  };

  if (isLoading || !user) {
    return (
      <main className="psf-auth">
        <div className="psf-auth__shell"><div>Loading…</div></div>
      </main>
    );
  }

  return (
    <MenuProvider>
      <div className={`psf-shell ${rail ? "psf-shell--rail" : ""}`}>
        <Sidebar isOpen={drawer} onClose={() => setDrawer(false)} onExpand={() => rail && toggleRail()} />
        <div className="psf-shell__body">
          <Topbar onMenuClick={() => setDrawer(true)} onRailClick={toggleRail} />
          <main className="psf-shell__main" id="main"><RwFieldsScope />{children}</main>
        </div>
      </div>
    </MenuProvider>
  );
}
