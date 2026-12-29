import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bug, ChevronDown, ChevronRight, Pause, Play, Square } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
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

  const isRunning = run && ["executing", "exploring", "generating_tests", "paused"].includes(run.status);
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
        action === "pause" ? api.pauseRun : action === "resume" ? api.resumeRun : api.cancelRun;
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
        <PageHeader title="Execution" subtitle="Real-time Playwright execution, controls, and step evidence." />
        <EmptyState
          icon={Play}
          title="No test run selected"
          description="Start a test run to watch live autonomous exploration, execution, and verification."
          actionLabel="New Test"
          actionTo="/new-test"
        />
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222633] bg-[#10141D] px-3 py-1.5 text-[12px] font-medium text-[#F5F5F7] hover:bg-[#171C28]"
              >
                <Bug className="h-3.5 w-3.5 text-[#E45B65]" />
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

      {error && <Notification type="error" message={error} onDismiss={() => setError("")} className="mb-4" />}
      {notice && <Notification type="info" message={notice} onDismiss={() => setNotice("")} className="mb-4" />}

      {/* Live Status Row */}
      <div className="grid grid-cols-2 gap-y-4 pb-5 border-b border-[#222633] sm:grid-cols-6">
        <div className="pr-4 sm:border-r sm:border-[#222633]">
          <StatusBadge value={run.status} />
          <p className="mt-1.5 text-[11px] text-[#9299A8] truncate">{run.current_phase}</p>
        </div>
        <div className="pl-4 sm:px-4 sm:border-r sm:border-[#222633]">
          <p className="text-[22px] font-semibold leading-none text-[#F5F5F7]">{c.passed || 0}</p>
          <p className="mt-1.5 text-[11px] text-[#35B879]">Passed</p>
        </div>
        <div className="pr-4 sm:px-4 sm:border-r sm:border-[#222633]">
          <p className="text-[22px] font-semibold leading-none text-[#F5F5F7]">{confirmedCount}</p>
          <p className="mt-1.5 text-[11px] text-[#E45B65]">Confirmed Bugs</p>
        </div>
        <div className="pl-4 sm:px-4 sm:border-r sm:border-[#222633]">
          <p className="text-[22px] font-semibold leading-none text-[#F5F5F7]">{potentialCount}</p>
          <p className="mt-1.5 text-[11px] text-[#D99B43]">Potential Bugs</p>
        </div>
        <div className="pr-4 sm:px-4 sm:border-r sm:border-[#222633]">
          <p className="text-[22px] font-semibold leading-none font-mono text-[#F5F5F7]">
            {run.completed_steps || 0}
            <span className="text-[13px] text-[#636A79]">/{run.total_steps || 0}</span>
          </p>
          <p className="mt-1.5 text-[11px] text-[#9299A8]">Steps ({remainingSteps} left)</p>
        </div>
        <div className="pl-4 sm:pl-4">
          <p className="text-[22px] font-semibold leading-none font-mono text-[#F5F5F7]">
            {run.progress_percent}%
          </p>
          <p className="mt-1.5 text-[11px] text-[#9299A8] truncate">
            {run.current_test_code || "Idle"}
          </p>
        </div>
      </div>

      {/* Progress Hairline */}
      <div className="mb-3 h-[2px] w-full bg-[#181C28]">
        <div
          className="h-full bg-[#8875FF] transition-all duration-300"
          style={{ width: `${run.progress_percent}%` }}
        />
      </div>

      {/* Current Page / Action indicator */}
      <div className="mb-6 flex flex-col gap-1 text-[12px] text-[#9299A8] sm:flex-row sm:items-center sm:justify-between">
        <span className="truncate">
          <span className="text-[#F5F5F7] font-medium">Action:</span> {run.current_action || "—"}
        </span>
        {run.current_url && (
          <span className="font-mono text-[11px] text-[#636A79] truncate max-w-sm">
            {run.current_url}
          </span>
        )}
      </div>

      {/* Screenshot + Activity Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mb-8">
        <div className="overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Latest Screenshot
            </h2>
          </div>
          {latestShot ? (
            <img
              src={assetUrl(latestShot)}
              alt="Latest Playwright screenshot"
              className="w-full max-h-[260px] bg-[#080A10] object-cover object-top"
            />
          ) : (
            <div className="py-16 text-center text-[12px] text-[#9299A8]">
              Screenshots appear automatically during execution.
            </div>
          )}
        </div>

        <div className="flex flex-col overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Activity Timeline
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto bg-[#0D1018] p-3.5 font-mono text-[11px] max-h-[260px] space-y-1.5">
            {(run.run_logs || []).length === 0 ? (
              <p className="text-[#636A79]">Waiting for events...</p>
            ) : (
              run.run_logs.map((lg) => (
                <div
                  key={lg.id}
                  className={
                    lg.level === "error"
                      ? "text-[#E45B65]"
                      : lg.level === "warning"
                        ? "text-[#D99B43]"
                        : lg.level === "success"
                          ? "text-[#35B879]"
                          : "text-[#9299A8]"
                  }
                >
                  <span className="text-[#636A79]">[{lg.agent}]</span> {lg.message}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Filterable Expandable Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[14px] font-semibold text-[#F5F5F7]">
              Results ({filteredResults.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    filter === f
                      ? "border-[#8875FF] bg-[#19162D] text-[#F5F5F7]"
                      : "border-[#222633] bg-transparent text-[#9299A8] hover:text-[#F5F5F7]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#222633] overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
            {filteredResults.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12px] text-[#9299A8]">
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
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#141925]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {open ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9299A8]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9299A8]" />
                        )}
                        <span className="font-mono text-[12px] text-[#9299A8] shrink-0">
                          {r.test_code}
                        </span>
                        <span className="truncate text-[13px] font-medium text-[#F5F5F7]">
                          {r.test_title}
                        </span>
                        {r.is_retest && (
                          <span className="rounded bg-[#19162D] px-1.5 py-0.5 text-[10px] font-medium text-[#8875FF]">
                            RETEST
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <StatusBadge value={r.verification_class || r.status} />
                        <span className="hidden sm:inline font-mono text-[11px] text-[#636A79]">
                          {r.duration_ms}ms
                        </span>
                      </div>
                    </button>

                    {open && (
                      <div className="space-y-4 border-t border-[#222633] bg-[#0D1018] px-5 py-4 text-[12px]">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.06em] text-[#636A79]">
                              Actual Result / Reason
                            </p>
                            <p className="mt-1 text-[#F5F5F7] leading-relaxed">{r.actual_result}</p>
                          </div>
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.06em] text-[#636A79]">
                              Classification &amp; Attempts
                            </p>
                            <p className="mt-1 text-[#9299A8] leading-relaxed">
                              {r.classification_reason} (Attempts: {r.attempt_count || 1})
                            </p>
                          </div>
                        </div>

                        {r.step_logs?.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-[11px] uppercase tracking-[0.06em] text-[#636A79]">
                              Step-by-Step Logs
                            </p>
                            <div className="space-y-1 rounded-md border border-[#222633] bg-[#080A10] p-3 font-mono text-[11px]">
                              {r.step_logs.map((st, idx) => (
                                <div
                                  key={idx}
                                  className={st.status === "failed" ? "text-[#E45B65]" : "text-[#9299A8]"}
                                >
                                  {st.order}. [{st.action}] {st.detail || st.description}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {r.screenshot_path && (
                          <div className="overflow-hidden rounded-md border border-[#222633] bg-[#080A10] max-w-lg">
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
