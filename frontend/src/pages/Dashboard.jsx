import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FileText, Plus, RotateCcw } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { DataTable } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Modal } from "../components/Modal";
import { Notification } from "../components/Notification";

export function Dashboard({ onSelectRun, refreshTrigger }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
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

  const handleConfirmReset = async () => {
    setResetting(true);
    setError("");
    try {
      const res = await api.resetDashboard();
      await loadDashboard();
      setConfirmResetOpen(false);
      setNotice(
        res.message ||
          "Dashboard reset successfully. Historical records remain preserved."
      );
    } catch (err) {
      setError(err.message || "Failed to reset dashboard.");
    } finally {
      setResetting(false);
    }
  };

  if (loading) return <LoadingState label="Loading overview..." />;

  const m = data?.metrics || {
    total_runs: 0,
    historical_total_runs: 0,
    passed_tests: 0,
    failed_tests: 0,
    bugs_detected: 0,
  };
  const resetState = data?.reset_state || { is_reset: false };
  const recentRuns = data?.recent_runs || [];
  const hasHistoricalRuns = (m.historical_total_runs || 0) > 0;
  const canReset =
    m.total_runs > 0 ||
    m.passed_tests > 0 ||
    m.failed_tests > 0 ||
    m.bugs_detected > 0 ||
    recentRuns.length > 0 ||
    (data?.recent_activity?.length || 0) > 0;

  const openRun = (r) => {
    onSelectRun(r.id);
    if (r.status === "explored") navigate("/exploration");
    else if (r.status === "tests_ready") navigate("/test-cases");
    else if (r.status === "completed") navigate("/reports");
    else navigate("/execution");
  };

  return (
    <div>
      <PageHeader
        title="Good evening"
        subtitle="Monitor your website testing activity."
        showCursor
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setConfirmResetOpen(true)}
              disabled={!canReset}
              title="Reset dashboard counters and clear Recent Activity"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Dashboard</span>
            </Button>
            <Button onClick={() => navigate("/new-test")}>
              <Plus className="h-4 w-4" />
              <span>New Test</span>
            </Button>
          </div>
        }
      />

      {error && (
        <Notification
          type="error"
          message={error}
          onDismiss={() => setError("")}
          className="mb-6"
        />
      )}
      {notice && (
        <Notification
          type="success"
          message={notice}
          onDismiss={() => setNotice("")}
          className="mb-6"
        />
      )}

      {/* Four minimal statistics with vertical dividers */}
      <div className="grid grid-cols-2 gap-y-6 pb-8 border-b border-[#222633] sm:grid-cols-4">
        <div className="pr-6 sm:border-r sm:border-[#222633]">
          <p
            className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#F5F5F7]"
            data-testid="total-runs-value"
          >
            {m.total_runs}
          </p>
          <p className="mt-2.5 text-[12px] text-[#9299A8]">Total Executions</p>
        </div>

        <div className="pl-6 sm:px-6 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#F5F5F7]">
              {m.passed_tests}
            </p>
            <span className="h-2 w-2 rounded-full bg-[#35B879]" />
          </div>
          <p className="mt-2.5 text-[12px] text-[#9299A8]">Passed</p>
        </div>

        <div className="pr-6 sm:px-6 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#F5F5F7]">
              {m.failed_tests}
            </p>
            <span className="h-2 w-2 rounded-full bg-[#E45B65]" />
          </div>
          <p className="mt-2.5 text-[12px] text-[#9299A8]">Failed</p>
        </div>

        <div className="pl-6 sm:pl-6">
          <p className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#F5F5F7]">
            {m.bugs_detected}
          </p>
          <p className="mt-2.5 text-[12px] text-[#9299A8]">Bugs Found</p>
        </div>
      </div>

      {/* Recent activity or clean empty state */}
      {recentRuns.length === 0 ? (
        <div className="pt-4">
          <EmptyState
            icon={FileText}
            title={resetState.is_reset ? "No recent activity" : "No test runs yet"}
            description={
              resetState.is_reset
                ? "Your dashboard counter and recent activity were reset. Start a new test to see fresh executions here."
                : "Start your first website test to see results here."
            }
            actionLabel="New Test"
            actionTo="/new-test"
          />
          {resetState.is_reset && hasHistoricalRuns && (
            <div className="-mt-12 pb-8 text-center">
              <button
                type="button"
                onClick={() => navigate("/test-runs")}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#9299A8] transition-colors hover:text-[#F5F5F7]"
              >
                <span>
                  View {m.historical_total_runs} preserved historical{" "}
                  {m.historical_total_runs === 1 ? "run" : "runs"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="pt-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[14px] font-semibold text-[#F5F5F7]">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate("/test-runs")}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#9299A8] transition-colors hover:text-[#F5F5F7]"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <DataTable
            columns={[
              {
                key: "id",
                label: "Run",
                render: (r) => (
                  <span className="font-mono text-[12px] text-[#9299A8]">#{r.id}</span>
                ),
              },
              {
                key: "project_name",
                label: "Project",
                render: (r) => (
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5F5F7] truncate">{r.project_name}</p>
                    <p className="text-[11px] text-[#9299A8] truncate max-w-[240px]">
                      {r.project_url}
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
                key: "results",
                label: "Pass / Fail",
                render: (r) => (
                  <span className="text-[12px] font-mono">
                    <span className="text-[#35B879]">{r.passed_count}</span>
                    <span className="text-[#636A79]"> / </span>
                    <span className="text-[#E45B65]">{r.failed_count}</span>
                  </span>
                ),
              },
              {
                key: "bugs_count",
                label: "Bugs",
                render: (r) => (
                  <span className="text-[12px] font-mono text-[#9299A8]">
                    {r.bugs_count}
                  </span>
                ),
              },
              {
                key: "action",
                label: "",
                align: "right",
                render: () => (
                  <span className="inline-flex items-center gap-1 text-[12px] text-[#9299A8]">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                ),
              },
            ]}
            rows={recentRuns.slice(0, 6)}
            onRowClick={openRun}
          />
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal
        open={confirmResetOpen}
        onClose={() => {
          if (!resetting) setConfirmResetOpen(false);
        }}
        title="Reset Dashboard?"
      >
        <p className="text-[13px] leading-relaxed text-[#9299A8]">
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
