import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bug, Play } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function LiveExecution({ runs, selectedRunId, onSelectRun, onRunsChanged }) {
  const [run, setRun] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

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
    loadAll();
  }, [selectedRunId]);

  const isRunning = run && ["executing", "exploring", "generating_tests"].includes(run.status);
  usePolling(loadAll, 1500, Boolean(selectedRunId && isRunning));

  const startExecution = async () => {
    setStarting(true);
    try {
      await api.executeRun(selectedRunId);
      await loadAll();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  if (loading) return <LoadingState label="Loading execution status..." />;

  if (!selectedRunId || !run) {
    return (
      <div>
        <PageHeader title="Execution" subtitle="Real-time Playwright browser execution and evidence logs." />
        <EmptyState
          icon={Play}
          title="No test run selected"
          description="Generate test cases from an exploration run to execute them in Chromium."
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

  return (
    <div>
      <RunSubNav run={run} runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />

      <PageHeader
        title="Live Execution"
        subtitle={`${run.project.name} · ${run.project.url}`}
        actions={
          <>
            {c.bugs > 0 && (
              <Link
                to="/bugs"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#222633] bg-[#10141D] px-3.5 py-2 text-[13px] font-medium text-[#F5F5F7] hover:bg-[#171C28]"
              >
                <Bug className="h-3.5 w-3.5 text-[#E45B65]" />
                <span>Bugs ({c.bugs})</span>
              </Link>
            )}
            <Button
              onClick={startExecution}
              loading={starting || isRunning}
              disabled={(run.test_cases?.length || 0) === 0}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{results.length > 0 ? "Re-run Suite" : "Execute Tests"}</span>
            </Button>
          </>
        }
      />

      {error && <Notification type="error" message={error} className="mb-5" />}

      {/* Minimal summary stats row */}
      <div className="grid grid-cols-2 gap-y-5 pb-6 border-b border-[#222633] sm:grid-cols-5">
        <div className="pr-5 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">{c.passed || 0}</p>
            <span className="h-2 w-2 rounded-full bg-[#35B879]" />
          </div>
          <p className="mt-2 text-[12px] text-[#9299A8]">Passed</p>
        </div>
        <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">{c.failed || 0}</p>
            <span className="h-2 w-2 rounded-full bg-[#E45B65]" />
          </div>
          <p className="mt-2 text-[12px] text-[#9299A8]">Failed</p>
        </div>
        <div className="pr-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">{c.skipped || 0}</p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Skipped</p>
        </div>
        <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">
            {(c.needs_review || 0) + (c.automation_error || 0)}
          </p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Review / Error</p>
        </div>
        <div className="pr-5 sm:pl-5">
          <p className="text-[24px] font-semibold leading-none font-mono text-[#F5F5F7]">
            {run.progress_percent}%
          </p>
          <p className="mt-2 text-[12px] text-[#9299A8] truncate">{run.current_phase}</p>
        </div>
      </div>

      {/* Thin progress line */}
      <div className="mb-6 h-[2px] w-full bg-[#181C28]">
        <div
          className="h-full bg-[#8875FF] transition-all duration-300"
          style={{ width: `${run.progress_percent}%` }}
        />
      </div>

      {/* Screenshot + Logs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mb-6">
        <div className="overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Latest Browser Screenshot
            </h2>
          </div>
          {latestShot ? (
            <img
              src={assetUrl(latestShot)}
              alt="Latest Playwright browser screenshot"
              className="w-full max-h-[280px] bg-[#080A10] object-cover object-top"
            />
          ) : (
            <div className="py-16 text-center text-[12px] text-[#9299A8]">
              Screenshots appear automatically during execution.
            </div>
          )}
        </div>

        <div className="flex flex-col overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Execution Logs
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto bg-[#0D1018] p-3.5 font-mono text-[11px] max-h-[280px] space-y-1.5">
            {(run.run_logs || []).length === 0 ? (
              <p className="text-[#636A79]">Waiting for execution logs...</p>
            ) : (
              run.run_logs.map((lg) => (
                <div
                  key={lg.id}
                  className={
                    lg.level === "error"
                      ? "text-[#E45B65]"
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

      {/* Results Table */}
      {results.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-[14px] font-semibold text-[#F5F5F7]">
            Executed Results ({results.length})
          </h2>
          <DataTable
            columns={[
              {
                key: "test_code",
                label: "Test ID",
                render: (r) => (
                  <span className="font-mono text-[12px] text-[#9299A8]">
                    {r.test_code}
                    {r.is_retest && (
                      <span className="ml-1.5 text-[10px] text-[#8875FF]">RETEST</span>
                    )}
                  </span>
                ),
              },
              {
                key: "test_title",
                label: "Test Name",
                render: (r) => (
                  <div>
                    <p className="font-medium text-[#F5F5F7]">{r.test_title}</p>
                    <p className="mt-0.5 text-[11px] text-[#9299A8] line-clamp-1">
                      {r.actual_result}
                    </p>
                  </div>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (r) => <StatusBadge value={r.status} />,
              },
              {
                key: "duration_ms",
                label: "Duration",
                align: "right",
                render: (r) => (
                  <span className="font-mono text-[12px] text-[#9299A8]">
                    {r.duration_ms}ms
                  </span>
                ),
              },
            ]}
            rows={results}
          />
        </div>
      )}
    </div>
  );
}
