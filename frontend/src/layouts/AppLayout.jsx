import { useState } from "react";
import { Menu, Sun } from "lucide-react";
import { Sidebar } from "../components/Sidebar";

export function AppLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#080A10] text-[#F5F5F7]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        <Sidebar />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-60">
            <Sidebar
              onNavigate={() => setMobileOpen(false)}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        <header className="flex h-14 items-center justify-between px-4 sm:px-8 lg:px-12">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-[#9299A8] hover:bg-[#141824] hover:text-[#F5F5F7] lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block" />
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9299A8]"
            title="Dark theme active (Linear minimalist palette)"
            aria-label="Dark theme indicator"
          >
            <Sun className="h-4 w-4 stroke-[1.75]" />
          </span>
        </header>

        <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 pb-16 pt-4 sm:px-8 lg:px-12">
          {children}
        </main>
      </div>
    </div>
  );
}
