import { NavLink } from "react-router-dom";
import {
  BarChart2,
  Bug,
  Clock,
  FolderKanban,
  Home,
  ListChecks,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { Logo } from "./Logo";

export const NAV_ITEMS = [
  { to: "/", label: "Overview", icon: Home, end: true },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/test-runs", label: "Test Runs", icon: Clock },
  { to: "/test-cases", label: "Test Cases", icon: ListChecks },
  { to: "/bugs", label: "Bug Reports", icon: Bug },
  { to: "/reports", label: "Reports", icon: BarChart2 },
  { to: "/settings", label: "Settings", icon: Settings },
];

/** Slim icon-only sidebar rail on desktop (mirrors reference layout). */
export function SlimSidebar() {
  return (
    <aside
      className="hidden lg:flex lg:w-[58px] lg:shrink-0 lg:flex-col lg:items-center lg:justify-between border-r border-[#E8ECF2] bg-[#FFFFFF] py-3"
      aria-label="Quick navigation"
    >
      <nav className="flex flex-col items-center gap-1.5 pt-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            aria-label={label}
            className={({ isActive }) =>
              `flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 ${
                isActive
                  ? "bg-[#F1EEFC] text-[#6855D9] shadow-[inset_0_0_0_1px_#E4DDFB]"
                  : "text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
              }`
            }
          >
            <Icon className="h-[17px] w-[17px] stroke-[1.75]" />
          </NavLink>
        ))}
      </nav>

      <NavLink
        to="/new-test"
        title="Start New Test"
        aria-label="Start New Test"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#FFFFFF] text-[#172033] shadow-[0_1px_2px_rgba(23,32,51,0.04)] transition-all duration-[180ms] hover:bg-[#F1EEFC] hover:border-[#DDD6FE] hover:text-[#6855D9] active:scale-[0.95]"
      >
        <Plus className="h-4 w-4 stroke-[2]" />
      </NavLink>
    </aside>
  );
}

/** Labelled navigation drawer for tablet/mobile viewports. */
export function MobileSidebar({ onNavigate, onCloseMobile }) {
  return (
    <div className="flex h-full flex-col bg-[#FFFFFF] border-r border-[#E8ECF2]">
      <div className="flex h-14 items-center justify-between border-b border-[#E8ECF2] px-4">
        <NavLink to="/" onClick={onNavigate} className="focus:outline-none">
          <Logo />
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-[#F1EEFC] text-[#6855D9]"
                  : "text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#E8ECF2] p-4">
        <NavLink
          to="/new-test"
          onClick={onNavigate}
          className="tc-pill-primary flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Start Testing</span>
        </NavLink>
      </div>
    </div>
  );
}
