import { useState } from "react";
import { MobileSidebar, SlimSidebar } from "../components/Sidebar";
import { TopNav } from "../components/TopNav";

export function AppLayout({ children, runs, onSelectRun }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#172033]">
      {/* Horizontal Top Bar */}
      <TopNav
        onOpenMobile={() => setMobileOpen(true)}
        runs={runs}
        onSelectRun={onSelectRun}
      />

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#172033]/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-64 shadow-xl">
            <MobileSidebar
              onNavigate={() => setMobileOpen(false)}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Body: Slim Icon Rail + Spacious Canvas */}
      <div className="flex flex-1 min-h-0">
        <SlimSidebar />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-14 pt-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
