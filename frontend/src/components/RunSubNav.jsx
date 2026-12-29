import { NavLink } from "react-router-dom";

const TABS = [
  { to: "/exploration", label: "Exploration" },
  { to: "/test-cases", label: "Test Cases" },
  { to: "/execution", label: "Execution" },
  { to: "/reports", label: "Reports" },
];

export function RunSubNav({ run, runs, selectedRunId, onSelectRun }) {
  if (!runs || runs.length === 0) return null;
  return (
    <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-[#E8ECF2] bg-[#FFFFFF] px-3 py-2 shadow-[0_1px_2px_rgba(23,32,51,0.03)] sm:flex-row sm:items-center">
      <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Run views">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `rounded-full px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-all duration-150 ${
                isActive
                  ? "bg-[#F1EEFC] text-[#6855D9]"
                  : "text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <div className="flex items-center gap-2 px-1">
        <span className="text-[11px] font-medium text-[#778196]">Active Run</span>
        <select
          value={selectedRunId || ""}
          onChange={(e) => onSelectRun?.(Number(e.target.value))}
          aria-label="Select active test run"
          className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[12px] font-medium text-[#172033] focus:border-[#6855D9] focus:outline-none max-w-[230px]"
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · {r.project_name}
            </option>
          ))}
        </select>
        {run?.duration_seconds ? (
          <span className="hidden md:inline rounded-full bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#778196] border border-[#E8ECF2]">
            {run.duration_seconds}s
          </span>
        ) : null}
      </div>
    </div>
  );
}
