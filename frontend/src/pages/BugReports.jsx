import { useEffect, useState } from "react";
import { Bug, ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { Select } from "../components/FormField";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

const STATUS_OPTIONS = [
  "Open",
  "Fixed",
  "Retesting",
  "Verified Fixed",
  "Still Unresolved",
  "Needs Investigation",
  "Reopened",
];

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function BugReports({ onRunsChanged }) {
  const [bugs, setBugs] = useState([]);
  const [retests, setRetests] = useState([]);
  const [tab, setTab] = useState("bugs");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedBug, setSelectedBug] = useState(null);
  const [showTech, setShowTech] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [bugData, retestData] = await Promise.all([
        api.listBugs({ severity: severityFilter, status: statusFilter }),
        api.listRetests(),
      ]);
      setBugs(bugData);
      setRetests(retestData);
      setSelectedBug((prev) =>
        prev ? bugData.find((b) => b.id === prev.id) || prev : null
      );
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [severityFilter, statusFilter]);

  const anyRetesting = bugs.some((b) => b.status === "Retesting");
  usePolling(loadData, 1500, anyRetesting);

  const handleStatusChange = async (bugId, status) => {
    try {
      const updated = await api.updateBug(bugId, { status });
      setBugs((prev) => prev.map((b) => (b.id === bugId ? updated : b)));
      if (selectedBug?.id === bugId) setSelectedBug(updated);
      setNotice(`Updated ${updated.bug_code} status to ${status}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRetest = async (bugId) => {
    try {
      const res = await api.retestBug(bugId);
      setNotice(res.message || "Retest started in a fresh Chromium session.");
      await loadData();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState label="Loading bug reports..." />;

  return (
    <div>
      <PageHeader
        title="Bug Reports"
        subtitle="Evidence-backed defects detected during browser execution."
        actions={
          tab === "bugs" && (
            <div className="flex items-center gap-2 shrink-0">
              <Select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="rounded-full !w-36"
                aria-label="Filter by severity"
              >
                <option value="">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-full !w-40"
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          )
        }
      />

      {/* Pill Tab Switcher */}
      <div className="mb-5 inline-flex items-center rounded-full border border-[#E8ECF2] bg-[#FFFFFF] p-1 shadow-[0_1px_2px_rgba(23,32,51,0.03)]">
        <button
          type="button"
          onClick={() => setTab("bugs")}
          className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-all duration-150 ${
            tab === "bugs"
              ? "bg-[#F1EEFC] text-[#6855D9]"
              : "text-[#778196] hover:text-[#172033]"
          }`}
        >
          Detected Bugs ({bugs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("retests")}
          className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition-all duration-150 ${
            tab === "retests"
              ? "bg-[#F1EEFC] text-[#6855D9]"
              : "text-[#778196] hover:text-[#172033]"
          }`}
        >
          Retest History ({retests.length})
        </button>
      </div>

      {error && (
        <Notification type="error" message={error} onDismiss={() => setError("")} className="mb-4" />
      )}
      {notice && (
        <Notification type="success" message={notice} onDismiss={() => setNotice("")} className="mb-4" />
      )}

      {tab === "bugs" ? (
        bugs.length === 0 ? (
          <div className="tc-card">
            <EmptyState
              icon={Bug}
              title="No bugs found"
              description="Run a test suite to detect defects and collect screenshot evidence."
              actionLabel="New Test"
              actionTo="/new-test"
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
                render: (b) => (
                  <div>
                    <p className="font-medium text-[#172033] line-clamp-1 max-w-[290px]">
                      {b.title}
                    </p>
                    <p className="text-[11px] text-[#778196] truncate max-w-[220px]">
                      {b.project_name} · {b.test_code}
                    </p>
                  </div>
                ),
              },
              {
                key: "severity",
                label: "Severity",
                render: (b) => <StatusBadge value={b.severity} />,
              },
              {
                key: "verification_status",
                label: "Verification",
                render: (b) => (
                  <div className="flex flex-col items-start">
                    <StatusBadge value={b.verification_status || "Potential bug"} />
                    <span className="mt-1 font-mono text-[10px] text-[#98A2B3]">
                      {b.confidence_score || 0}% confidence
                    </span>
                  </div>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (b) => <StatusBadge value={b.status} />,
              },
              {
                key: "created_at",
                label: "Date",
                align: "right",
                render: (b) => (
                  <span className="text-[12px] text-[#778196] whitespace-nowrap">
                    {formatDate(b.created_at)}
                  </span>
                ),
              },
            ]}
            rows={bugs}
            onRowClick={(b) => {
              setSelectedBug(b);
              setShowTech(false);
            }}
          />
        )
      ) : (
        <DataTable
          columns={[
            {
              key: "bug_code",
              label: "Bug ID",
              render: (r) => (
                <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                  {r.bug_code}
                </span>
              ),
            },
            {
              key: "previous_status",
              label: "Previous",
              render: (r) => <StatusBadge value={r.previous_status} />,
            },
            {
              key: "latest_status",
              label: "Latest",
              render: (r) => <StatusBadge value={r.latest_status} />,
            },
            {
              key: "bug_status_after",
              label: "Result",
              render: (r) => <StatusBadge value={r.bug_status_after} />,
            },
            {
              key: "notes",
              label: "Notes",
              render: (r) => (
                <span className="text-[12px] text-[#778196] line-clamp-1 max-w-[320px]">
                  {r.notes}
                </span>
              ),
            },
            {
              key: "duration_ms",
              label: "Duration",
              align: "right",
              render: (r) => (
                <span className="font-mono text-[12px] text-[#98A2B3]">{r.duration_ms}ms</span>
              ),
            },
          ]}
          rows={retests}
          emptyRow="No retest attempts recorded yet."
        />
      )}

      {/* Detailed Bug Modal with Expandable Technical Logs */}
      <Modal
        open={Boolean(selectedBug)}
        onClose={() => setSelectedBug(null)}
        title={selectedBug ? `${selectedBug.bug_code} · ${selectedBug.title}` : ""}
        subtitle={selectedBug ? `${selectedBug.test_code} · ${selectedBug.affected_page}` : ""}
        wide
      >
        {selectedBug && (
          <div className="space-y-5 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8ECF2]">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={selectedBug.severity} />
                <StatusBadge value={selectedBug.verification_status || "Potential bug"} />
                <StatusBadge value={selectedBug.status} />
                <span className="font-mono text-[11px] text-[#778196] ml-1">
                  {selectedBug.confidence_score || 0}% · {selectedBug.reproduced_count || 1}× repro
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  value={selectedBug.status}
                  onChange={(e) => handleStatusChange(selectedBug.id, e.target.value)}
                  className="rounded-full !w-36 !py-1.5 !text-[12px]"
                  aria-label="Update bug status"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  onClick={() => handleRetest(selectedBug.id)}
                  loading={selectedBug.status === "Retesting"}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{selectedBug.status === "Retesting" ? "Retesting" : "Retest"}</span>
                </Button>
              </div>
            </div>

            {selectedBug.severity_rationale && (
              <p className="text-[12px] text-[#778196]">
                <span className="font-semibold text-[#172033]">Severity rationale: </span>
                {selectedBug.severity_rationale}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#128054]">
                  Expected Behaviour
                </p>
                <p className="mt-1.5 text-[12px] text-[#172033] leading-relaxed">
                  {selectedBug.expected_behaviour}
                </p>
              </div>
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#C03645]">
                  Actual Behaviour
                </p>
                <p className="mt-1.5 text-[12px] text-[#172033] leading-relaxed">
                  {selectedBug.actual_behaviour}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                Steps to Reproduce
              </p>
              <ol className="space-y-1.5 rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] p-4 text-[12px] text-[#172033]">
                {(selectedBug.steps_to_reproduce || []).map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>

            {selectedBug.screenshot_path && (
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                  Screenshot Evidence
                </p>
                <div className="overflow-hidden rounded-xl border border-[#E8ECF2] bg-[#F8FAFC]">
                  <img
                    src={assetUrl(selectedBug.screenshot_path)}
                    alt={`Evidence for ${selectedBug.bug_code}`}
                    className="w-full max-h-[340px] object-contain"
                  />
                </div>
              </div>
            )}

            {/* Expandable Technical Details */}
            {(selectedBug.console_errors?.length > 0 || selectedBug.execution_logs?.length > 0) && (
              <div className="overflow-hidden rounded-xl border border-[#E8ECF2]">
                <button
                  type="button"
                  onClick={() => setShowTech((s) => !s)}
                  className="flex w-full items-center justify-between bg-[#F8FAFC] px-4 py-2.5 text-[12px] font-medium text-[#172033] hover:bg-[#F1F5F9]"
                >
                  <span>Technical Logs &amp; Console Errors</span>
                  {showTech ? (
                    <ChevronDown className="h-4 w-4 text-[#778196]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-[#778196]" />
                  )}
                </button>
                {showTech && (
                  <div className="space-y-3 border-t border-[#E8ECF2] bg-[#FFFFFF] p-4">
                    {selectedBug.console_errors?.length > 0 && (
                      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 font-mono text-[11px] text-[#C03645] space-y-1">
                        {selectedBug.console_errors.map((ce, i) => (
                          <div key={i}>{ce}</div>
                        ))}
                      </div>
                    )}
                    {selectedBug.execution_logs?.length > 0 && (
                      <div className="max-h-40 overflow-y-auto rounded-lg border border-[#E8ECF2] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#475569] space-y-1">
                        {selectedBug.execution_logs.map((lg, i) => (
                          <div key={i} className={lg.status === "failed" ? "text-[#DC4C5A]" : ""}>
                            {lg.order}. [{lg.action}] {lg.detail || lg.description}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedBug.evidence_notes && (
              <p className="text-[11px] text-[#778196]">{selectedBug.evidence_notes}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
