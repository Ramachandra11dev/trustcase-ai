import { Link, NavLink } from "react-router-dom";
import {
  BarChart2,
  Bug,
  ChevronDown,
  Clock,
  Home,
  List,
  Play,
  Settings,
  X,
} from "lucide-react";
import { Logo } from "./Logo";

const PRIMARY_NAV = [
  { to: "/", label: "Overview", icon: Home, end: true },
  { to: "/new-test", label: "New Test", icon: Play },
  { to: "/test-runs", label: "Test Runs", icon: Clock },
  { to: "/test-cases", label: "Test Cases", icon: List },
  { to: "/bugs", label: "Bug Reports", icon: Bug },
  { to: "/reports", label: "Reports", icon: BarChart2 },
];

export function Sidebar({ onNavigate, onCloseMobile }) {
  return (
    <div className="flex h-full flex-col bg-[#0D1018] border-r border-[#222633]">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5">
        <Link to="/" onClick={onNavigate} className="focus:outline-none">
          <Logo />
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1 text-[#9299A8] hover:bg-[#161A26] hover:text-[#F5F5F7] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 pt-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {PRIMARY_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-[#19162D] text-[#F5F5F7]"
                  : "text-[#9299A8] hover:bg-[#141824] hover:text-[#F5F5F7]"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4 w-4 shrink-0 stroke-[1.75] ${
                    isActive ? "text-[#8875FF]" : "text-[#9299A8]"
                  }`}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* Divider before Settings */}
        <div className="my-4 border-t border-[#222633]" />

        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
              isActive
                ? "bg-[#19162D] text-[#F5F5F7]"
                : "text-[#9299A8] hover:bg-[#141824] hover:text-[#F5F5F7]"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Settings
                className={`h-4 w-4 shrink-0 stroke-[1.75] ${
                  isActive ? "text-[#8875FF]" : "text-[#9299A8]"
                }`}
              />
              <span>Settings</span>
            </>
          )}
        </NavLink>
      </nav>

      {/* Profile Footer */}
      <div className="border-t border-[#222633] px-4 py-4">
        <Link
          to="/settings"
          onClick={onNavigate}
          className="flex items-center justify-between gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-[#141824]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D1D5DB] text-[11px] font-semibold text-[#0D1018]">
              RM
            </div>
            <span className="truncate text-[13px] font-medium text-[#F5F5F7]">
              Ramachandra
            </span>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9299A8]" />
        </Link>
        <p className="mt-2 px-1 text-[11px] text-[#636A79]">v1.0.0</p>
      </div>
    </div>
  );
}
