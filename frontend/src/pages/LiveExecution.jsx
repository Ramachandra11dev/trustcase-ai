import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bug, ChevronDown, ChevronRight, Pause, Play, Square } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { StatCard } from "../components/StatCard";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

const FILTERS = [
  "All",
  "Passed",
  "Failed",
  "Confirmed Bugs",
  "Potential Bugs",
  "Needs Investigation",
  "Skipped",
];

export function LiveExecution({ runs, selectedRunId, onSelectRun, onRunsChanged }) {
  const [run, setRun] = useState(null);
  const [results, setResults] = useState([]);
  const [filter, setFilter] = useState("All");
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = async () => {
    if (!selectedRunId) {
      setLoading(false);
      return;
    }
    try {
      const [runData, resData] = await Promise.all([
        api.getRun(selectedRunId),
        api.getRunResults(selectedRunId),
      ]);
      setRun(runData);
      setResults(resData);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    setExpandedId(null);
    loadAll();
  }, [selectedRunId]);

  const isRunning =
    run && ["executing", "exploring", "generating_tests", "paused"].includes(run.status);
  usePolling(loadAll, 1500, Boolean(selectedRunId && isRunning));

  const startExecution = async () => {
    setStarting(true);
    try {
      await api.executeRun(selectedRunId);
      setNotice("Test execution started.");
      await loadAll();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  const handleControl = async (action) => {
    try {
      const fn =
        action === "pause"
          ? api.pauseRun
          : action === "resume"
            ? api.resumeRun
            : api.cancelRun;
      const res = await fn(selectedRunId);
      setNotice(res.message);
      await loadAll();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState label="Loading execution status..." />;

  if (!selectedRunId || !run) {
    return (
      <div>
        <PageHeader
          title="Live Execution"
          subtitle="Real-time Playwright execution, controls, and step evidence."
        />
        <div className="tc-card">
          <EmptyState
            icon={Play}
            title="No test run selected"
            description="Start a test run to watch live autonomous exploration, execution, and verification."
            actionLabel="New Test"
            actionTo="/new-test"
          />
        </div>
      </div>
    );
  }

  const c = run.counts || {};
  const latestShot =
    results.find((r) => r.screenshot_path)?.screenshot_path ||
    (run.screenshots || []).slice(-1)[0]?.file_path;

  const confirmedCount = results.filter((r) => r.verification_class === "Confirmed bug").length;
  const potentialCount = results.filter((r) => r.verification_class === "Potential bug").length;

  const filteredResults = results.filter((r) => {
    if (filter === "All") return true;
    if (filter === "Passed") return r.status === "Passed";
    if (filter === "Failed") return r.status === "Failed";
    if (filter === "Confirmed Bugs") return r.verification_class === "Confirmed bug";
    if (filter === "Potential Bugs") return r.verification_class === "Potential bug";
    if (filter === "Needs Investigation")
      return r.status === "Needs Review" || r.status === "Automation Error";
    if (filter === "Skipped") return r.status === "Skipped" || r.status === "Blocked";
    return true;
  });

  const remainingSteps = Math.max(0, (run.total_steps || 0) - (run.completed_steps || 0));

  return (
    <div>
      <RunSubNav run={run} runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />

      <PageHeader
        title="Live Execution"
        subtitle={`${run.project.name} · Mode: ${(run.testing_depth || "deep").toUpperCase()} · ${run.project.url}`}
        actions={
          <>
            {isRunning && run.control_state !== "paused" && run.status !== "paused" && (
              <Button variant="secondary" size="sm" onClick={() => handleControl("pause")}>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </Button>
            )}
            {(run.control_state === "paused" || run.status === "paused") && (
              <Button variant="secondary" size="sm" onClick={() => handleControl("resume")}>
                <Play className="h-3.5 w-3.5" />
                <span>Resume</span>
              </Button>
            )}
            {isRunning && (
              <Button variant="danger" size="sm" onClick={() => handleControl("cancel")}>
                <Square className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </Button>
            )}
            {c.bugs > 0 && (
              <Link
                to="/bugs"
                className="tc-pill-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-[#172033] transition-all duration-150"
              >
                <Bug className="h-3.5 w-3.5 text-[#DC4C5A]" />
                <span>Bugs ({c.bugs})</span>
              </Link>
            )}
            {!isRunning && (
              <Button
                onClick={startExecution}
                loading={starting}
                disabled={(run.test_cases?.length || 0) === 0}
              >
                <Play className="h-3.5 w-3.5" />
                <span>{results.length > 0 ? "Re-run Suite" : "Execute Tests"}</span>
              </Button>
            )}
          </>
        }
      />

      {error && (
        <Notification type="error" message={error} onDismiss={() => setError("")} className="mb-4" />
      )}
      {notice && (
        <Notification type="info" message={notice} onDismiss={() => setNotice("")} className="mb-4" />
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3.5 mb-5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="tc-card-soft p-3.5 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-[#778196]">Stage</p>
          <div className="mt-2">
            <StatusBadge value={run.status} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#98A2B3] truncate">{run.current_phase}</p>
        </div>
        <StatCard label="Passed" value={c.passed || 0} dotColor="bg-[#16A36A]" />
        <StatCard label="Confirmed Bugs" value={confirmedCount} dotColor="bg-[#DC4C5A]" />
        <StatCard label="Potential Bugs" value={potentialCount} dotColor="bg-[#D99024]" />
        <StatCard
          label="Steps"
          value={`${run.completed_steps || 0}/${run.total_steps || 0}`}
          sublabel={`${remainingSteps} remaining`}
        />
        <StatCard
          label="Progress"
          value={`${run.progress_percent}%`}
          sublabel={run.current_test_code || "Idle"}
        />
      </div>

      {/* Slim progress bar + current action */}
      <div className="mb-6 rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] p-4 space-y-2">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
          <div
            className="h-full rounded-full bg-[#4F8DF7] transition-all duration-300"
            style={{ width: `${run.progress_percent}%` }}
          />
        </div>
        <div className="flex flex-col gap-1 text-[12px] text-[#778196] sm:flex-row sm:items-center sm:justify-between">
          <span className="truncate">
            <span className="font-semibold text-[#172033]">Action:</span>{" "}
            {run.current_action || "—"}
          </span>
          {run.current_url && (
            <span className="font-mono text-[11px] text-[#98A2B3] truncate max-w-sm">
              {run.current_url}
            </span>
          )}
        </div>
      </div>

      {/* Screenshot + Timeline */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 mb-7">
        <div className="tc-card overflow-hidden">
          <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
              Latest Screenshot
            </h2>
          </div>
          {latestShot ? (
            <img
              src={assetUrl(latestShot)}
              alt="Latest Playwright screenshot"
              className="w-full max-h-[270px] bg-[#F8FAFC] object-cover object-top"
            />
          ) : (
            <div className="py-16 text-center text-[12px] text-[#778196]">
              Screenshots appear automatically during execution.
            </div>
          )}
        </div>

        <div className="tc-card flex flex-col overflow-hidden">
          <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
              Activity Timeline
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3.5 font-mono text-[11px] max-h-[270px] space-y-1.5">
            {(run.run_logs || []).length === 0 ? (
              <p className="text-[#98A2B3]">Waiting for events...</p>
            ) : (
              run.run_logs.map((lg) => (
                <div
                  key={lg.id}
                  className={
                    lg.level === "error"
                      ? "text-[#DC4C5A]"
                      : lg.level === "warning"
                        ? "text-[#B46E10]"
                        : lg.level === "success"
                          ? "text-[#16A36A]"
                          : "text-[#475569]"
                  }
                >
                  <span className="text-[#98A2B3]">[{lg.agent}]</span> {lg.message}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Expandable Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[15px] font-semibold text-[#172033]">
              Results ({filteredResults.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-all duration-150 ${
                    filter === f
                      ? "border-[#6855D9] bg-[#F1EEFC] text-[#6855D9]"
                      : "border-[#E8ECF2] bg-[#FFFFFF] text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="tc-card divide-y divide-[#EEF2F7] overflow-hidden">
            {filteredResults.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12px] text-[#778196]">
                No results match the selected filter.
              </p>
            ) : (
              filteredResults.map((r) => {
                const open = expandedId === r.id;
                return (
                  <div key={r.id}>
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : r.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {open ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#778196]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#778196]" />
                        )}
                        <span className="font-mono text-[12px] font-medium text-[#6855D9] shrink-0">
                          {r.test_code}
                        </span>
                        <span className="truncate text-[13px] font-medium text-[#172033]">
                          {r.test_title}
                        </span>
                        {r.is_retest && (
                          <span className="rounded-full bg-[#F1EEFC] px-2 py-0.5 text-[10px] font-semibold text-[#6855D9]">
                            RETEST
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusBadge value={r.verification_class || r.status} />
                        <span className="hidden sm:inline font-mono text-[11px] text-[#98A2B3]">
                          {r.duration_ms}ms
                        </span>
                      </div>
                    </button>

                    {open && (
                      <div className="space-y-4 border-t border-[#E8ECF2] bg-[#F8FAFC] px-5 py-4 text-[12px]">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                              Actual Result / Reason
                            </p>
                            <p className="mt-1 text-[#172033] leading-relaxed">{r.actual_result}</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                              Classification &amp; Attempts
                            </p>
                            <p className="mt-1 text-[#778196] leading-relaxed">
                              {r.classification_reason} (Attempts: {r.attempt_count || 1})
                            </p>
                          </div>
                        </div>

                        {r.step_logs?.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                              Step-by-Step Logs
                            </p>
                            <div className="space-y-1 rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] p-3 font-mono text-[11px]">
                              {r.step_logs.map((st, idx) => (
                                <div
                                  key={idx}
                                  className={st.status === "failed" ? "text-[#DC4C5A]" : "text-[#475569]"}
                                >
                                  {st.order}. [{st.action}] {st.detail || st.description}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {r.screenshot_path && (
                          <div className="overflow-hidden rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] max-w-lg">
                            <img
                              src={assetUrl(r.screenshot_path)}
                              alt={`Screenshot for ${r.test_code}`}
                              className="w-full max-h-[260px] object-contain"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
