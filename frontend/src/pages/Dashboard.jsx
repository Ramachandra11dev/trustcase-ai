import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FileText, Plus } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { DataTable } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function Dashboard({ onSelectRun, refreshTrigger }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api
      .dashboard()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  if (loading) return <LoadingState label="Loading overview..." />;

  const m = data?.metrics || {
    total_runs: 0,
    passed_tests: 0,
    failed_tests: 0,
    bugs_detected: 0,
  };
  const recentRuns = data?.recent_runs || [];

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
          <Button onClick={() => navigate("/new-test")}>
            <Plus className="h-4 w-4" />
            <span>New Test</span>
          </Button>
        }
      />

      {error && <Notification type="error" message={error} className="mb-6" />}

      {/* Four minimal statistics with vertical dividers */}
      <div className="grid grid-cols-2 gap-y-6 pb-8 border-b border-[#222633] sm:grid-cols-4">
        <div className="pr-6 sm:border-r sm:border-[#222633]">
          <p className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#F5F5F7]">
            {m.total_runs}
          </p>
          <p className="mt-2.5 text-[12px] text-[#9299A8]">Total Runs</p>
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

      {/* Recent activity or exact approved empty state */}
      {recentRuns.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No test runs yet"
          description="Start your first website test to see results here."
          actionLabel="New Test"
          actionTo="/new-test"
        />
      ) : (
        <div className="pt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-[#F5F5F7]">
              Recent Test Activity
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
    </div>
  );
}
