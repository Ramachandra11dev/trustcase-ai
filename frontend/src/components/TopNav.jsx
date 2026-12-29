import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Bug,
  Clock,
  FolderKanban,
  Menu,
  Play,
  Search,
} from "lucide-react";
import { api } from "../services/api";
import { Logo } from "./Logo";
import { Button, IconButton } from "./Button";
import { Modal } from "./Modal";
import { NAV_ITEMS } from "./Sidebar";
import { StatusBadge } from "./StatusBadge";

export function TopNav({ onOpenMobile, runs = [], onSelectRun }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [activity, setActivity] = useState([]);
  const notifRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  // Keyboard shortcut Cmd/Ctrl + K opens global search
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Load real backend items when Search or Notifications open
  useEffect(() => {
    if (!searchOpen) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    Promise.all([
      api.listProjects().catch(() => []),
      api.listBugs().catch(() => []),
    ]).then(([p, b]) => {
      setProjects(p);
      setBugs(b);
    });
  }, [searchOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    api
      .dashboard()
      .then((d) => setActivity(d.recent_activity || []))
      .catch(() => setActivity([]));
  }, [notifOpen]);

  // Close notifications on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const onDoc = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [notifOpen]);

  const q = searchQuery.trim().toLowerCase();
  const matchedProjects = projects.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)
  );
  const matchedRuns = runs.filter(
    (r) =>
      !q ||
      r.project_name.toLowerCase().includes(q) ||
      `#${r.id}`.includes(q) ||
      r.status.toLowerCase().includes(q)
  );
  const matchedBugs = bugs.filter(
    (b) =>
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.bug_code.toLowerCase().includes(q)
  );

  const jumpTo = (path, runId) => {
    if (runId && onSelectRun) onSelectRun(runId);
    setSearchOpen(false);
    setSearchQuery("");
    navigate(path);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E8ECF2] bg-[#FFFFFF]/95 px-3 backdrop-blur-sm lg:px-0">
        {/* Left: brand circle aligned over slim rail + horizontal nav links */}
        <div className="flex items-center min-w-0">
          <div className="flex items-center gap-2 lg:w-[58px] lg:justify-center lg:shrink-0 lg:border-r lg:border-[#E8ECF2] lg:h-14">
            <button
              type="button"
              onClick={onOpenMobile}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="focus:outline-none" aria-label="TRUSTCASE AI Home">
              <Logo compact />
            </Link>
          </div>

          <nav
            className="hidden lg:flex lg:items-center lg:gap-1 lg:pl-4"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all duration-150 ${
                    isActive
                      ? "text-[#172033] bg-[#F3F6FA]"
                      : "text-[#778196] hover:text-[#172033] hover:bg-[#F8FAFC]"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Right: Search capsule, New Test / action pill, Notification circle, Avatar */}
        <div className="flex items-center gap-2 shrink-0 lg:pr-5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:flex h-9 w-48 md:w-56 items-center justify-between gap-2 rounded-full border border-[#E8ECF2] bg-[#F8FAFC] px-3.5 text-[12px] text-[#778196] transition-all duration-150 hover:border-[#D4DCE7] hover:bg-[#F3F6FA]"
            aria-label="Search or ask AI"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#98A2B3]" />
              <span className="truncate">Search projects, runs...</span>
            </span>
            <kbd className="hidden md:inline-flex items-center rounded border border-[#E2E8F0] bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-medium text-[#778196]">
              ⌘K
            </kbd>
          </button>

          <IconButton
            onClick={() => setSearchOpen(true)}
            className="sm:hidden"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </IconButton>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/new-test")}
            className="hidden md:inline-flex h-9 px-4"
          >
            <Play className="h-3 w-3 text-[#6855D9]" />
            <span>New Test</span>
          </Button>

          {/* Notifications popover */}
          <div className="relative" ref={notifRef}>
            <IconButton
              onClick={() => setNotifOpen((o) => !o)}
              active={notifOpen}
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </IconButton>
            {notifOpen && (
              <div className="absolute right-0 top-11 z-40 w-80 overflow-hidden rounded-2xl border border-[#E8ECF2] bg-[#FFFFFF] shadow-[0_12px_32px_-8px_rgba(23,32,51,0.14)]">
                <div className="flex items-center justify-between border-b border-[#E8ECF2] px-4 py-3">
                  <span className="text-[13px] font-semibold text-[#172033]">
                    Recent Activity
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate("/test-runs");
                    }}
                    className="text-[11px] font-medium text-[#6855D9] hover:underline"
                  >
                    View runs
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#EEF2F7]">
                  {activity.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[12px] text-[#778196]">
                      No recent activity.
                    </p>
                  ) : (
                    activity.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (onSelectRun && item.run_id) onSelectRun(item.run_id);
                          navigate("/execution");
                        }}
                        className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-[#F8FAFC]"
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                            item.level === "error"
                              ? "bg-[#DC4C5A]"
                              : item.level === "success"
                                ? "bg-[#16A36A]"
                                : "bg-[#4F8DF7]"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-medium text-[#172033] truncate">
                            {item.agent} · Run #{item.run_id}
                          </p>
                          <p className="text-[11px] text-[#778196] line-clamp-2">
                            {item.message}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/settings"
            title="Settings & Profile"
            aria-label="User profile and settings"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] text-[11px] font-semibold text-white shadow-[0_1px_3px_rgba(23,32,51,0.12)] transition-transform duration-150 hover:scale-[1.03]"
            style={{
              background: "linear-gradient(135deg, #6855D9 0%, #4F8DF7 100%)",
            }}
          >
            RM
          </Link>
        </div>
      </header>

      {/* Quick Search / Command Modal (real backend data) */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Quick Search"
        subtitle="Jump to projects, test runs, bug reports, or start a new test."
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
            <input
              ref={inputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, run IDs, or bugs..."
              className="w-full rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-[13px] text-[#172033] placeholder-[#98A2B3] focus:border-[#6855D9] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#6855D9]/15"
            />
          </div>

          <div className="max-h-80 overflow-y-auto space-y-4">
            {/* Quick Actions */}
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#98A2B3]">
                Quick Actions
              </p>
              <button
                type="button"
                onClick={() => jumpTo("/new-test")}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-[#172033] transition-colors hover:bg-[#F3F6FA]"
              >
                <span className="flex items-center gap-2.5">
                  <Play className="h-4 w-4 text-[#6855D9]" />
                  Start a new website test
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#98A2B3]" />
              </button>
            </div>

            {matchedProjects.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#98A2B3]">
                  Projects ({matchedProjects.length})
                </p>
                {matchedProjects.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => jumpTo("/projects")}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#F3F6FA]"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FolderKanban className="h-4 w-4 shrink-0 text-[#4F8DF7]" />
                      <span className="truncate text-[13px] font-medium text-[#172033]">
                        {p.name}
                      </span>
                    </span>
                    <span className="text-[11px] text-[#778196] truncate max-w-[160px]">
                      {p.url}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {matchedRuns.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#98A2B3]">
                  Test Runs ({matchedRuns.length})
                </p>
                {matchedRuns.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      jumpTo(r.status === "completed" ? "/reports" : "/execution", r.id)
                    }
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#F3F6FA]"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Clock className="h-4 w-4 shrink-0 text-[#778196]" />
                      <span className="truncate text-[13px] font-medium text-[#172033]">
                        #{r.id} · {r.project_name}
                      </span>
                    </span>
                    <StatusBadge value={r.status} />
                  </button>
                ))}
              </div>
            )}

            {matchedBugs.length > 0 && (
              <div>
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#98A2B3]">
                  Bug Reports ({matchedBugs.length})
                </p>
                {matchedBugs.slice(0, 4).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => jumpTo("/bugs")}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#F3F6FA]"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Bug className="h-4 w-4 shrink-0 text-[#DC4C5A]" />
                      <span className="truncate text-[13px] font-medium text-[#172033]">
                        {b.bug_code} · {b.title}
                      </span>
                    </span>
                    <StatusBadge value={b.severity} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
