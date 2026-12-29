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
    <div className="mb-6 flex flex-col justify-between gap-3 border-b border-[#222633] sm:flex-row sm:items-center">
      <nav className="flex items-center gap-5 overflow-x-auto" aria-label="Run views">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `relative -mb-px border-b-2 pb-2.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "border-[#8875FF] text-[#F5F5F7]"
                  : "border-transparent text-[#9299A8] hover:text-[#F5F5F7]"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <div className="flex items-center gap-2 pb-2 sm:pb-2.5">
        <span className="text-[11px] text-[#636A79]">Run</span>
        <select
          value={selectedRunId || ""}
          onChange={(e) => onSelectRun?.(Number(e.target.value))}
          aria-label="Select active test run"
          className="rounded-md border border-[#222633] bg-[#0D1018] px-2.5 py-1 text-[12px] text-[#F5F5F7] focus:border-[#8875FF] focus:outline-none max-w-[220px]"
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · {r.project_name}
            </option>
          ))}
        </select>
        {run && (
          <span className="hidden md:inline text-[11px] text-[#636A79] font-mono">
            {run.duration_seconds ? `${run.duration_seconds}s` : ""}
          </span>
        )}
      </div>
    </div>
  );
}
