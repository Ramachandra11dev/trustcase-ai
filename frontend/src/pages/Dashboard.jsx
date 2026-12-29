import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart2,
  Bug,
  Calendar,
  Compass,
  FileText,
  Filter,
  FolderKanban,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { Button, IconButton } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Modal } from "../components/Modal";
import { Notification } from "../components/Notification";

const CUSTOMIZE_KEY = "trustcase_overview_prefs";

function loadOverviewPrefs() {
  try {
    return {
      showChart: true,
      showProgress: true,
      ...JSON.parse(localStorage.getItem(CUSTOMIZE_KEY) || "{}"),
    };
  } catch {
    return { showChart: true, showProgress: true };
  }
}

function CustomChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  return (
    <div className="rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] px-3.5 py-2.5 text-[12px] shadow-[0_10px_28px_-6px_rgba(23,32,51,0.14)]">
      <p className="font-semibold text-[#172033]">{row.fullName || row.xLabel}</p>
      <p className="text-[11px] text-[#98A2B3] truncate max-w-[200px]">
        #{row.runId} · {row.url}
      </p>
      <div className="mt-1.5 space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#778196]">
            <span className="h-2 w-2 rounded-full bg-[#4F8DF7]" />
            Passed
          </span>
          <span className="font-semibold text-[#172033]">{row.passed ?? 0}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#778196]">
            <span className="h-2 w-2 rounded-full bg-[#DC4C5A]" />
            Failed
          </span>
          <span className="font-semibold text-[#172033]">{row.failed ?? 0}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#778196]">
            <span className="h-2 w-2 rounded-full bg-[#6855D9]" />
            Bugs
          </span>
          <span className="font-semibold text-[#172033]">{row.bugs ?? 0}</span>
        </div>
        <div className="border-t border-[#EEF2F7] pt-1 flex items-center justify-between gap-4">
          <span className="text-[#778196]">Total Cases</span>
          <span className="font-semibold text-[#172033]">{row.total ?? 0}</span>
        </div>
      </div>
    </div>
  );
}

function shortSiteName(name, url) {
  let label = (name || "").trim();
  if (!label && url) {
    try {
      label = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      label = url;
    }
  }
  const firstWord = label.split(/\s+/)[0] || label;
  if (firstWord.length >= 3 && label.length > 12) return firstWord.slice(0, 12);
  if (label.length > 12) return `${label.slice(0, 11).trim()}…`;
  return label || "Site";
}

export function Dashboard({ onSelectRun, refreshTrigger }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("runs"); // "runs" | "projects"
  const [dateWindow, setDateWindow] = useState("all"); // all | 7d | 30d
  const [statusFilter, setStatusFilter] = useState("all"); // all | completed | failed
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [prefs, setPrefs] = useState(loadOverviewPrefs);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const customizeRef = useRef(null);
  const navigate = useNavigate();

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.dashboard();
      setData(res);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshTrigger]);

  useEffect(() => {
    if (!customizeOpen) return;
    const onDoc = (e) => {
      if (customizeRef.current && !customizeRef.current.contains(e.target)) {
        setCustomizeOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [customizeOpen]);

  const togglePref = (key) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(CUSTOMIZE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    setError("");
    try {
      const res = await api.resetDashboard();
      await loadDashboard();
      setConfirmResetOpen(false);
      setNotice(
        res.message ||
          "Dashboard reset successfully. Historical test runs, projects, and bug reports remain preserved."
      );
    } catch (err) {
      setError(err.message || "Failed to reset dashboard.");
    } finally {
      setResetting(false);
    }
  };

  const cycleStatusFilter = () => {
    setStatusFilter((prev) =>
      prev === "all" ? "completed" : prev === "completed" ? "failed" : "all"
    );
  };

  const m = data?.metrics || {
    total_runs: 0,
    historical_total_runs: 0,
    total_cases: 0,
    passed_tests: 0,
    failed_tests: 0,
    bugs_detected: 0,
    open_bugs: 0,
    verified_bugs: 0,
    success_rate: 0,
  };
  const resetState = data?.reset_state || { is_reset: false };
  const allRecentRuns = data?.recent_runs || [];
  const projects = data?.recent_projects || [];

  const filteredRuns = useMemo(() => {
    const now = Date.now();
    return allRecentRuns.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (dateWindow !== "all" && r.created_at) {
        const ageDays = (now - new Date(r.created_at).getTime()) / (1000 * 60 * 60 * 24);
        if (dateWindow === "7d" && ageDays > 7) return false;
        if (dateWindow === "30d" && ageDays > 30) return false;
      }
      return true;
    });
  }, [allRecentRuns, statusFilter, dateWindow]);

  const chartData = useMemo(() => {
    const ordered = [...filteredRuns].reverse().slice(-6);
    return ordered.map((r) => ({
      key: String(r.id),
      runId: r.id,
      xLabel: shortSiteName(r.project_name, r.project_url),
      fullName: r.project_name || r.project_url,
      url: r.project_url || "",
      passed: r.passed_count || 0,
      failed: r.failed_count || 0,
      bugs: r.bugs_count || 0,
      total: r.test_cases_count || 0,
      remaining: Math.max(0, (r.test_cases_count || 0) - (r.passed_count || 0)),
    }));
  }, [filteredRuns]);

  const chartLabelMap = useMemo(
    () => Object.fromEntries(chartData.map((d) => [d.key, d.xLabel])),
    [chartData]
  );

  const peakPassed = useMemo(
    () => Math.max(0, ...chartData.map((d) => d.passed || 0)),
    [chartData]
  );

  const canReset =
    m.total_runs > 0 ||
    m.passed_tests > 0 ||
    m.failed_tests > 0 ||
    m.bugs_detected > 0 ||
    allRecentRuns.length > 0 ||
    (data?.recent_activity?.length || 0) > 0;

  const openRun = (r) => {
    onSelectRun(r.id);
    if (r.status === "explored") navigate("/exploration");
    else if (r.status === "tests_ready") navigate("/test-cases");
    else if (r.status === "completed") navigate("/reports");
    else navigate("/execution");
  };

  if (loading) return <LoadingState label="Loading overview..." />;

  const executedTotal = m.passed_tests + m.failed_tests;
  const passRatePct = executedTotal > 0 ? Math.round((m.passed_tests / executedTotal) * 100) : 0;
  const verifiedPct =
    m.bugs_detected > 0 ? Math.round((m.verified_bugs / m.bugs_detected) * 100) : 0;

  const QUICK_ACTIONS = [
    {
      title: "Create New Test",
      desc: "Configure URL, objective & depth",
      icon: Play,
      label: "Create",
      to: "/new-test",
    },
    {
      title: "Explore Website",
      desc: "Inspect pages, elements & site map",
      icon: Compass,
      label: "Explore",
      to: "/exploration",
    },
    {
      title: "View Test Runs",
      desc: `${m.historical_total_runs} total historical ${m.historical_total_runs === 1 ? "run" : "runs"}`,
      icon: FileText,
      label: "Open",
      to: "/test-runs",
    },
    {
      title: "View Bug Reports",
      desc: `${m.open_bugs} open in current window`,
      icon: Bug,
      label: "Review",
      to: "/bugs",
    },
    {
      title: "Generate Report",
      desc: "Export evidence-backed PDF & JSON",
      icon: BarChart2,
      label: "Reports",
      to: "/reports",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header row closely mirroring reference */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#172033]">
            Overview
          </h1>
          {statusFilter !== "all" && (
            <p className="mt-0.5 text-[12px] text-[#6855D9] font-medium">
              Filtered by status: {statusFilter}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Customize popover */}
          <div className="relative" ref={customizeRef}>
            <Button
              variant="secondary"
              size="sm"
              className="h-9 px-3.5"
              onClick={() => setCustomizeOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#778196]" />
              <span>Customize</span>
            </Button>
            {customizeOpen && (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl border border-[#E8ECF2] bg-[#FFFFFF] p-3 shadow-[0_12px_32px_-8px_rgba(23,32,51,0.14)] space-y-2">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#98A2B3]">
                  Dashboard Sections
                </p>
                <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-[12px] text-[#172033] hover:bg-[#F8FAFC]">
                  <span>Activity Chart</span>
                  <input
                    type="checkbox"
                    checked={prefs.showChart}
                    onChange={() => togglePref("showChart")}
                    className="accent-[#6855D9]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-[12px] text-[#172033] hover:bg-[#F8FAFC]">
                  <span>Progress Meters</span>
                  <input
                    type="checkbox"
                    checked={prefs.showProgress}
                    onChange={() => togglePref("showProgress")}
                    className="accent-[#6855D9]"
                  />
                </label>
              </div>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="h-9 px-3.5"
            onClick={() => setConfirmResetOpen(true)}
            disabled={!canReset}
            title="Reset dashboard counters and clear Recent Activity"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#778196]" />
            <span>Reset Dashboard</span>
          </Button>

          {/* Date filter pill */}
          <div className="relative inline-flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#778196]" />
            <select
              value={dateWindow}
              onChange={(e) => setDateWindow(e.target.value)}
              aria-label="Filter dashboard date range"
              className="tc-pill-secondary h-9 cursor-pointer appearance-none rounded-full pl-8 pr-7 text-[12px] font-medium text-[#172033] focus:border-[#6855D9] focus:outline-none"
            >
              <option value="all">All runs</option>
              <option value="7d">This week</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>

          {/* Circular filter toggle */}
          <IconButton
            active={statusFilter !== "all"}
            onClick={cycleStatusFilter}
            title={`Quick status filter (${statusFilter})`}
            aria-label={`Filter by status: ${statusFilter}`}
          >
            <Filter className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>

      {error && (
        <Notification type="error" message={error} onDismiss={() => setError("")} />
      )}
      {notice && (
        <Notification type="success" message={notice} onDismiss={() => setNotice("")} />
      )}

      {/* Main two-column reference layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.58fr_1fr]">
        {/* LEFT COLUMN: 4 Stat Cards + Chart + Tabbed Projects / Recent Runs */}
        <div className="flex flex-col gap-5 min-w-0">
          {/* 4 compact white stat cards */}
          <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-[#E8ECF2] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,32,51,0.03)] sm:grid-cols-4">
            <div className="p-4 border-b border-r border-[#E8ECF2] sm:border-b-0">
              <p className="text-[12px] font-medium text-[#778196]">Total Executions</p>
              <div className="mt-2 flex items-baseline gap-2">
                <p
                  className="text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#172033] tabular-nums"
                  data-testid="total-runs-value"
                >
                  {m.total_runs}
                </p>
              </div>
              <p className="mt-2 text-[11px] text-[#98A2B3] truncate">
                {resetState.is_reset
                  ? `${m.historical_total_runs} preserved total`
                  : "Recorded sessions"}
              </p>
            </div>

            <div className="p-4 border-b border-[#E8ECF2] sm:border-b-0 sm:border-r">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-[#778196]">Passed Tests</p>
                <span className="h-2 w-2 rounded-full bg-[#16A36A]" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#172033] tabular-nums">
                  {m.passed_tests}
                </p>
                {executedTotal > 0 && (
                  <span className="text-[11px] font-medium text-[#16A36A]">
                    {passRatePct}%
                  </span>
                )}
              </div>
              <p className="mt-2 text-[11px] text-[#98A2B3] truncate">
                {m.total_cases} total cases
              </p>
            </div>

            <div className="p-4 border-r border-[#E8ECF2]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-[#778196]">Failed Tests</p>
                <span className="h-2 w-2 rounded-full bg-[#DC4C5A]" />
              </div>
              <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#172033] tabular-nums">
                {m.failed_tests}
              </p>
              <p className="mt-2 text-[11px] text-[#98A2B3] truncate">
                {executedTotal > 0 ? `${executedTotal} executed` : "No failures yet"}
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-[#778196]">Bugs Detected</p>
                <span className="h-2 w-2 rounded-full bg-[#6855D9]" />
              </div>
              <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#172033] tabular-nums">
                {m.bugs_detected}
              </p>
              <p className="mt-2 text-[11px] text-[#98A2B3] truncate">
                {m.open_bugs} open · {m.verified_bugs} verified
              </p>
            </div>
          </div>

          {/* Testing Activity Chart */}
          {prefs.showChart && (
            <div className="tc-card p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#172033]">
                    Testing Activity
                  </h2>
                  <p className="text-[11px] text-[#778196]">
                    Passed vs total test cases across recent runs
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#778196]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
                    Passed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#BFDBFE]" />
                    Total Cases
                  </span>
                </div>
              </div>

              {chartData.length === 0 ? (
                <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/70 text-center">
                  <BarChart2 className="mb-2 h-6 w-6 text-[#98A2B3]" />
                  <p className="text-[13px] font-medium text-[#172033]">
                    {resetState.is_reset ? "Activity cleared" : "No executions yet"}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#778196]">
                    Run a website test to populate live execution trends.
                  </p>
                </div>
              ) : (
                <div className="h-[235px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      barCategoryGap="22%"
                      margin={{ top: 8, right: 6, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#EEF2F7"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="key"
                        tickFormatter={(val) => chartLabelMap[val] || val}
                        stroke="#98A2B3"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        interval="preserveStartEnd"
                        minTickGap={10}
                      />
                      <YAxis
                        allowDecimals={false}
                        stroke="#98A2B3"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(79, 141, 247, 0.06)", radius: 10 }}
                        content={<CustomChartTooltip />}
                      />
                      <Bar dataKey="passed" stackId="a" radius={[8, 8, 8, 8]}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={
                              entry.passed === peakPassed && peakPassed > 0
                                ? "#2563EB"
                                : "#93C5FD"
                            }
                          />
                        ))}
                      </Bar>
                      <Bar
                        dataKey="remaining"
                        stackId="a"
                        fill="#E8F1FE"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* Tabbed Projects / Recent Test Runs section */}
          <div className="tc-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="inline-flex items-center rounded-full border border-[#E8ECF2] bg-[#F8FAFC] p-0.5">
                <button
                  type="button"
                  onClick={() => setTab("runs")}
                  className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-all duration-150 ${
                    tab === "runs"
                      ? "bg-[#FFFFFF] text-[#172033] shadow-sm"
                      : "text-[#778196] hover:text-[#172033]"
                  }`}
                >
                  Recent Test Runs
                </button>
                <button
                  type="button"
                  onClick={() => setTab("projects")}
                  className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-all duration-150 ${
                    tab === "projects"
                      ? "bg-[#FFFFFF] text-[#172033] shadow-sm"
                      : "text-[#778196] hover:text-[#172033]"
                  }`}
                >
                  Projects
                </button>
              </div>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => navigate(tab === "projects" ? "/projects" : "/test-runs")}
              >
                View all
              </Button>
            </div>

            {tab === "runs" ? (
              filteredRuns.length === 0 ? (
                <div className="py-4">
                  <EmptyState
                    icon={FileText}
                    title={resetState.is_reset ? "No recent activity" : "No test runs yet"}
                    description={
                      resetState.is_reset
                        ? "Dashboard counters and recent activity were reset. Start a new test to see fresh runs here."
                        : "Start your first website test to see results here."
                    }
                    actionLabel="New Test"
                    actionTo="/new-test"
                  />
                  {resetState.is_reset && m.historical_total_runs > 0 && (
                    <div className="-mt-10 pb-2 text-center">
                      <button
                        type="button"
                        onClick={() => navigate("/test-runs")}
                        className="text-[12px] font-medium text-[#6855D9] hover:underline"
                      >
                        View {m.historical_total_runs} preserved historical{" "}
                        {m.historical_total_runs === 1 ? "run" : "runs"} →
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#EEF2F7]">
                  {filteredRuns.slice(0, 5).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => openRun(r)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E8ECF2] bg-[#F8FAFC] text-[11px] font-semibold font-mono text-[#6855D9]">
                          #{r.id}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-[#172033]">
                            {r.project_name}
                          </p>
                          <p className="truncate text-[11px] text-[#778196]">
                            {r.project_url}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusBadge value={r.status} />
                        <span className="hidden sm:inline font-mono text-[12px]">
                          <span className="text-[#16A36A]">{r.passed_count}</span>
                          <span className="text-[#98A2B3]"> / </span>
                          <span className="text-[#DC4C5A]">{r.failed_count}</span>
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )
            ) : projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create a project or start a new test run to organize websites here."
                actionLabel="Projects"
                actionTo="/projects"
              />
            ) : (
              <div className="divide-y divide-[#EEF2F7]">
                {projects.slice(0, 5).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate("/projects")}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-[#F8FAFC]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E8ECF2] bg-[#F4F1FD] text-[#6855D9]">
                        <FolderKanban className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#172033]">
                          {p.name}
                        </p>
                        <p className="truncate text-[11px] text-[#778196]">{p.url}</p>
                      </div>
                    </div>
                    <span className="rounded-full border border-[#E8ECF2] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] text-[#778196]">
                      {p.run_count} {p.run_count === 1 ? "run" : "runs"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Start your next test + Action Rows + Progress Meters */}
        <div className="flex flex-col gap-5 min-w-0">
          <div className="tc-card p-5 flex flex-col gap-5">
            {/* CTA Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#172033]">
                  Start your next test
                </h2>
                <p className="mt-0.5 text-[12px] text-[#778196]">
                  Explore, test, prove &amp; retest autonomously.
                </p>
              </div>
              <Button size="sm" onClick={() => navigate("/new-test")}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Start Testing</span>
              </Button>
            </div>

            {/* Stacked action list rows */}
            <div className="overflow-hidden rounded-2xl border border-[#E8ECF2] divide-y divide-[#EEF2F7]">
              {QUICK_ACTIONS.map(({ title, desc, icon: Icon, label, to }) => (
                <div
                  key={title}
                  className="group flex items-center justify-between gap-3 bg-[#FFFFFF] px-3.5 py-3 transition-all duration-150 hover:bg-[#F8FAFC]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] text-[#6855D9] transition-colors group-hover:bg-[#F1EEFC]">
                      <Icon className="h-4 w-4 stroke-[1.8]" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#172033]">
                        {title}
                      </p>
                      <p className="truncate text-[11px] text-[#778196]">{desc}</p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    className="shrink-0"
                    onClick={() => navigate(to)}
                  >
                    {label}
                  </Button>
                </div>
              ))}
            </div>

            {/* Bottom slim progress bars */}
            {prefs.showProgress && (
              <div className="space-y-4 pt-1">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#172033]">Pass Rate</span>
                    <span className="font-mono text-[#778196]">
                      {executedTotal > 0 ? `${passRatePct}%` : "0%"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
                    <div
                      className="h-full rounded-full bg-[#4F8DF7] transition-all duration-300"
                      style={{ width: `${passRatePct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#172033]">Verified Bugs</span>
                    <span className="font-mono text-[#778196]">
                      {m.verified_bugs}/{m.bugs_detected}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
                    <div
                      className="h-full rounded-full bg-[#6855D9] transition-all duration-300"
                      style={{ width: `${verifiedPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Preserved History Footer Strip */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-[#172033]">
                  {m.historical_total_runs} historical{" "}
                  {m.historical_total_runs === 1 ? "run" : "runs"} preserved
                </p>
                <p className="truncate text-[11px] text-[#778196]">
                  AI Mode: {data?.ai_provider === "mock" ? "Local Planner" : data?.ai_provider}
                </p>
              </div>
              <Button variant="secondary" size="xs" onClick={() => navigate("/test-runs")}>
                History
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Non-destructive Reset Dashboard Confirmation Modal */}
      <Modal
        open={confirmResetOpen}
        onClose={() => {
          if (!resetting) setConfirmResetOpen(false);
        }}
        title="Reset Dashboard?"
      >
        <p className="text-[13px] leading-relaxed text-[#778196]">
          This will reset your dashboard counters (Total Executions, Passed, Failed,
          Bugs Found) and clear recent activity. Your historical test runs, projects
          and bug reports will remain preserved and accessible.
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <Button
            variant="secondary"
            onClick={() => setConfirmResetOpen(false)}
            disabled={resetting}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleConfirmReset}
            loading={resetting}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Dashboard</span>
          </Button>
        </div>
      </Modal>
    </div>
  );
}
