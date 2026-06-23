"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import Sidebar from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
    if (!isLoading && user?.must_change_password)
      router.push("/login/change-password");
  }, [isLoading, user, router]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  if (isLoading || !user) {
    return (
      <main className="psf-auth">
        <div className="psf-auth__shell">
          <div>Loading…</div>
        </div>
      </main>
    );
  }

  return (
    <div className="psf-shell">
      <Sidebar isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="psf-shell__body">
        <Topbar onMenuClick={() => setDrawerOpen(true)} />
        <main className="psf-shell__main">{children}</main>
      </div>
    </div>
  );
}
