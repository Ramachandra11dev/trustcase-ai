import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function Retesting({ onRunsChanged }) {
  const [bugs, setBugs] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [bugList, retestList] = await Promise.all([api.listBugs(), api.listRetests()]);
      setBugs(bugList);
      setHistory(retestList);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const anyRetesting = bugs.some((b) => b.status === "Retesting");
  usePolling(load, 1500, anyRetesting);

  const runRetest = async (bugId) => {
    try {
      await api.retestBug(bugId);
      await load();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState label="Loading retest queue..." />;

  return (
    <div className="space-y-8">
      <div>
        <PageHeader
          title="Retesting"
          subtitle="Rerun failed tests in a fresh browser session after deploying a fix."
        />
        {error && <Notification type="error" message={error} className="mb-5" />}

        {bugs.length === 0 ? (
          <div className="tc-card">
            <EmptyState
              icon={RefreshCw}
              title="No bugs to retest"
              description="Detected bugs appear here once a test execution fails."
              actionLabel="Bug Reports"
              actionTo="/bugs"
            />
          </div>
        ) : (
          <DataTable
            columns={[
              {
                key: "bug_code",
                label: "Bug ID",
                render: (b) => (
                  <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                    {b.bug_code}
                  </span>
                ),
              },
              {
                key: "title",
                label: "Title",
                render: (b) => <span className="font-medium text-[#172033]">{b.title}</span>,
              },
              {
                key: "status",
                label: "Status",
                render: (b) => <StatusBadge value={b.status} />,
              },
              {
                key: "latest",
                label: "Latest Retest",
                render: (b) =>
                  b.retest_history?.[0] ? (
                    <StatusBadge value={b.retest_history[0].latest_status} />
                  ) : (
                    <span className="text-[12px] text-[#98A2B3]">Not retested</span>
                  ),
              },
              {
                key: "action",
                label: "Action",
                align: "right",
                render: (b) => (
                  <Button
                    size="xs"
                    onClick={() => runRetest(b.id)}
                    loading={b.status === "Retesting"}
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{b.status === "Retesting" ? "Running" : "Retest"}</span>
                  </Button>
                ),
              },
            ]}
            rows={bugs}
          />
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-[15px] font-semibold text-[#172033]">Retest History</h2>
        <DataTable
          columns={[
            {
              key: "bug_code",
              label: "Bug ID",
              render: (h) => (
                <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                  {h.bug_code}
                </span>
              ),
            },
            {
              key: "previous_status",
              label: "Previous",
              render: (h) => <StatusBadge value={h.previous_status} />,
            },
            {
              key: "latest_status",
              label: "Latest",
              render: (h) => <StatusBadge value={h.latest_status} />,
            },
            {
              key: "bug_status_after",
              label: "After",
              render: (h) => <StatusBadge value={h.bug_status_after} />,
            },
            {
              key: "notes",
              label: "Notes",
              render: (h) => (
                <span className="text-[12px] text-[#778196] line-clamp-1 max-w-[300px]">
                  {h.notes}
                </span>
              ),
            },
          ]}
          rows={history}
          emptyRow="No retest attempts recorded yet."
        />
      </div>
    </div>
  );
}
