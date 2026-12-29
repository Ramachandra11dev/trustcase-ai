import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Plus, Search } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { Input, Select } from "../components/FormField";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function TestRuns({ onSelectRun }) {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api
      .listRuns()
      .then((res) => {
        setRuns(res);
        setError("");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const openRun = (r) => {
    onSelectRun(r.id);
    if (r.status === "explored") navigate("/exploration");
    else if (r.status === "tests_ready") navigate("/test-cases");
    else if (r.status === "completed") navigate("/reports");
    else navigate("/execution");
  };

  const filtered = runs.filter((r) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      r.project_name.toLowerCase().includes(q) ||
      r.project_url.toLowerCase().includes(q) ||
      `#${r.id}`.includes(q);
    const matchesStatus = !statusFilter || r.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  if (loading) return <LoadingState label="Loading test runs..." />;

  return (
    <div>
      <PageHeader
        title="Test Runs"
        subtitle="Inspect every exploration and execution session recorded in SQLite."
        actions={
          <Button onClick={() => navigate("/new-test")}>
            <Plus className="h-4 w-4" />
            <span>New Test</span>
          </Button>
        }
      />

      {error && <Notification type="error" message={error} className="mb-5" />}

      {runs.length === 0 ? (
        <div className="tc-card">
          <EmptyState
            icon={Clock}
            title="No test runs yet"
            description="Start your first website test to track explorations, executions, and results."
            actionLabel="New Test"
            actionTo="/new-test"
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by project, URL, or run ID..."
                className="rounded-full pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-full sm:w-44"
              aria-label="Filter runs by status"
            >
              <option value="">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="exploring">Exploring</option>
              <option value="explored">Explored</option>
              <option value="tests_ready">Tests Ready</option>
              <option value="executing">Executing</option>
              <option value="cancelled">Cancelled</option>
              <option value="failed">Failed</option>
            </Select>
          </div>

          <DataTable
            columns={[
              {
                key: "id",
                label: "Run",
                render: (r) => (
                  <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                    #{r.id}
                  </span>
                ),
              },
              {
                key: "project_name",
                label: "Project",
                render: (r) => (
                  <div>
                    <p className="font-medium text-[#172033]">{r.project_name}</p>
                    <p className="text-[11px] text-[#778196] truncate max-w-[240px]">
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
                key: "tests",
                label: "Pass / Fail",
                render: (r) => (
                  <span className="font-mono text-[12px] font-medium">
                    <span className="text-[#16A36A]">{r.passed_count}</span>
                    <span className="text-[#98A2B3]"> / </span>
                    <span className="text-[#DC4C5A]">{r.failed_count}</span>
                  </span>
                ),
              },
              {
                key: "bugs_count",
                label: "Bugs",
                render: (r) => (
                  <span className="rounded-full border border-[#E8ECF2] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#172033]">
                    {r.bugs_count}
                  </span>
                ),
              },
              {
                key: "action",
                label: "Action",
                align: "right",
                render: (r) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRun(r.id);
                        navigate("/exploration");
                      }}
                    >
                      Explore
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-[#6855D9]"
                      onClick={(e) => {
                        e.stopPropagation();
                        openRun(r);
                      }}
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={filtered}
            onRowClick={openRun}
            emptyRow="No runs match your filters."
          />
        </div>
      )}
    </div>
  );
}
