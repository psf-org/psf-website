"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { MenuProvider, isPreviewPage, useMenu } from "@/lib/dashboard/menu";
import SmsMode from "@/components/sms/SmsMode";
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
          <main className="psf-shell__main" id="main"><RwFieldsScope />{pathname.startsWith("/dashboard/sms") && <SmsMode />}<PreviewGate pathname={pathname}>{children}</PreviewGate></main>
        </div>
      </div>
    </MenuProvider>
  );
}

function PreviewGate({ pathname, children }) {
  const { preview, loading } = useMenu();
  if (loading) return children;
  if (!isPreviewPage(preview, pathname)) return children;
  return (
    <div className="ui-page">
      <section className="ui-card ui-empty" style={{ textAlign: "center", padding: 40 }}>
        <h1 style={{ marginBottom: 8 }}>This page is not open yet</h1>
        <p>It is being finished and will appear in your menu when it is ready.</p>
      </section>
    </div>
  );
}
