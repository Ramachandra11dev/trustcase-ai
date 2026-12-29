import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Eye, List, Play, RotateCcw, Search, SkipForward } from "lucide-react";
import { api } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button, IconButton } from "../components/Button";
import { Input, Select } from "../components/FormField";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function TestCases({ runs, selectedRunId, onSelectRun, onRunsChanged }) {
  const [run, setRun] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [query, setQuery] = useState("");
  const [inspectCase, setInspectCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const loadRun = async () => {
    if (!selectedRunId) {
      setLoading(false);
      return;
    }
    try {
      const data = await api.getRun(selectedRunId);
      setRun(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadRun();
  }, [selectedRunId]);

  const isPlanning = run?.status === "generating_tests";
  const isExecuting = run?.status === "executing";
  usePolling(loadRun, 1500, Boolean(selectedRunId && (isPlanning || isExecuting)));

  const handleGenerate = async () => {
    setBusy(true);
    try {
      await api.generateTests(selectedRunId);
      await loadRun();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleExecute = async () => {
    setBusy(true);
    try {
      await api.executeRun(selectedRunId);
      await loadRun();
      onRunsChanged?.();
      navigate("/execution");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setApproval = async (tcId, approval_status) => {
    try {
      await api.updateTestCase(tcId, { approval_status });
      await loadRun();
    } catch (err) {
      setError(err.message);
    }
  };

  const rerunOne = async (tcId) => {
    try {
      await api.rerunTestCase(tcId);
      setTimeout(loadRun, 1500);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState label="Loading test cases..." />;

  if (!selectedRunId || !run) {
    return (
      <div>
        <PageHeader
          title="Test Cases"
          subtitle="Review, approve, and run generated test scenarios."
        />
        <div className="tc-card">
          <EmptyState
            icon={List}
            title="No test run selected"
            description="Explore a website first to generate structured functional and edge-case tests."
            actionLabel="New Test"
            actionTo="/new-test"
          />
        </div>
      </div>
    );
  }

  const cases = run.test_cases || [];
  const categories = ["All", ...Array.from(new Set(cases.map((c) => c.category)))];
  const q = query.trim().toLowerCase();
  const filtered = cases.filter((c) => {
    if (categoryFilter !== "All" && c.category !== categoryFilter) return false;
    if (statusFilter && c.execution_status !== statusFilter) return false;
    if (priorityFilter && c.priority !== priorityFilter) return false;
    if (
      q &&
      !c.title.toLowerCase().includes(q) &&
      !c.test_code.toLowerCase().includes(q)
    )
      return false;
    return true;
  });
  const approvedCount = cases.filter((c) => c.approval_status === "approved").length;

  return (
    <div>
      <RunSubNav run={run} runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />

      <PageHeader
        title="Test Cases"
        subtitle={`${approvedCount} of ${cases.length} approved · Planner: ${
          run.ai_provider_used === "mock"
            ? "Local Deterministic Planner"
            : `${run.ai_provider_used} (${run.ai_model_used})`
        }`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleGenerate}
              loading={isPlanning}
              disabled={busy || isExecuting || (run.discovered_pages?.length || 0) === 0}
            >
              {cases.length > 0 ? "Regenerate" : "Generate Tests"}
            </Button>
            <Button
              onClick={handleExecute}
              disabled={busy || isExecuting || isPlanning || approvedCount === 0}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Execute ({approvedCount})</span>
            </Button>
          </>
        }
      />

      {error && <Notification type="error" message={error} className="mb-5" />}

      {isPlanning ? (
        <LoadingState label="Generating and validating structured test cases..." />
      ) : cases.length === 0 ? (
        <div className="tc-card">
          <EmptyState
            icon={List}
            title="No test cases yet"
            description="Generate scenarios from the explored pages to inspect and run them."
            actionLabel="Generate Test Cases"
            onAction={handleGenerate}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search + Status + Priority Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search test ID or title..."
                className="rounded-full pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-full sm:w-40"
              aria-label="Filter test cases by status"
            >
              <option value="">All Statuses</option>
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
              <option value="Pending">Pending</option>
              <option value="Skipped">Skipped</option>
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-full sm:w-40"
              aria-label="Filter test cases by priority"
            >
              <option value="">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </Select>
          </div>

          {/* Pill Category Filter Row */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-all duration-150 ${
                  categoryFilter === cat
                    ? "border-[#6855D9] bg-[#F1EEFC] text-[#6855D9]"
                    : "border-[#E8ECF2] bg-[#FFFFFF] text-[#778196] hover:bg-[#F3F6FA] hover:text-[#172033]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <DataTable
            columns={[
              {
                key: "test_code",
                label: "Test ID",
                render: (tc) => (
                  <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                    {tc.test_code}
                  </span>
                ),
              },
              {
                key: "title",
                label: "Test Title",
                render: (tc) => (
                  <div>
                    <p className="font-medium text-[#172033]">
                      {tc.title}
                      {tc.is_regression && (
                        <span className="ml-2 rounded-full bg-[#F1EEFC] px-2 py-0.5 text-[10px] font-semibold text-[#6855D9]">
                          REGRESSION
                        </span>
                      )}
                    </p>
                    {tc.priority_reason && (
                      <p className="mt-0.5 text-[11px] text-[#778196] line-clamp-1">
                        {tc.priority_reason}
                      </p>
                    )}
                    {tc.expectation_uncertain && (
                      <p className="mt-0.5 text-[11px] text-[#D99024]">
                        Expectation marked for review
                      </p>
                    )}
                  </div>
                ),
              },
              {
                key: "category",
                label: "Category",
                render: (tc) => (
                  <span className="text-[12px] text-[#778196] whitespace-nowrap">
                    {tc.category}
                  </span>
                ),
              },
              {
                key: "priority",
                label: "Priority",
                render: (tc) => <StatusBadge value={tc.priority} />,
              },
              {
                key: "execution_status",
                label: "Status",
                render: (tc) => <StatusBadge value={tc.execution_status} />,
              },
              {
                key: "actions",
                label: "Action",
                align: "right",
                render: (tc) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <IconButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setInspectCase(tc)}
                      title="Inspect test case"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </IconButton>
                    {tc.approval_status !== "approved" && (
                      <IconButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setApproval(tc.id, "approved")}
                        title="Approve"
                        className="text-[#16A36A] hover:bg-[#ECFDF5]"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </IconButton>
                    )}
                    {tc.approval_status !== "skipped" && (
                      <IconButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setApproval(tc.id, "skipped")}
                        title="Skip"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </IconButton>
                    )}
                    <IconButton
                      size="sm"
                      variant="ghost"
                      onClick={() => rerunOne(tc.id)}
                      title="Rerun"
                      className="text-[#6855D9] hover:bg-[#F1EEFC]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                ),
              },
            ]}
            rows={filtered}
            emptyRow="No test cases match your filters."
          />
        </div>
      )}

      <Modal
        open={Boolean(inspectCase)}
        onClose={() => setInspectCase(null)}
        title={inspectCase ? `${inspectCase.test_code} · ${inspectCase.title}` : ""}
        subtitle={
          inspectCase
            ? `${inspectCase.category} · Priority: ${inspectCase.priority} · Approval: ${inspectCase.approval_status}`
            : ""
        }
      >
        {inspectCase && (
          <div className="space-y-4 text-[13px]">
            <p className="text-[#778196] leading-relaxed">{inspectCase.description}</p>
            {(inspectCase.test_objective ||
              inspectCase.priority_reason ||
              inspectCase.verification_method) && (
              <div className="rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] p-3.5 space-y-1.5 text-[12px]">
                {inspectCase.test_objective && (
                  <p>
                    <span className="text-[#778196]">Objective:</span>{" "}
                    <span className="text-[#172033]">{inspectCase.test_objective}</span>
                  </p>
                )}
                {inspectCase.verification_method && (
                  <p>
                    <span className="text-[#778196]">Verification:</span>{" "}
                    <span className="text-[#172033]">{inspectCase.verification_method}</span>
                  </p>
                )}
                {inspectCase.priority_reason && (
                  <p>
                    <span className="text-[#778196]">Priority reason:</span>{" "}
                    <span className="text-[#172033]">{inspectCase.priority_reason}</span>
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                  Preconditions
                </p>
                <p className="mt-1.5 text-[12px] text-[#172033]">
                  {inspectCase.preconditions}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                  Expected Result
                </p>
                <p className="mt-1.5 text-[12px] text-[#172033]">
                  {inspectCase.expected_result}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                Steps ({inspectCase.steps?.length || 0})
              </p>
              <div className="divide-y divide-[#EEF2F7] overflow-hidden rounded-xl border border-[#E8ECF2] bg-[#FFFFFF]">
                {(inspectCase.steps || []).map((st) => (
                  <div key={st.id} className="px-3.5 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#172033]">
                        {st.step_order}. {st.description}
                      </span>
                      <span className="rounded-full bg-[#F1EEFC] px-2 py-0.5 font-mono text-[10px] font-medium text-[#6855D9]">
                        {st.action}
                      </span>
                    </div>
                    {(st.locator_value || st.value || st.expected) && (
                      <p className="mt-1 font-mono text-[11px] text-[#778196]">
                        {st.locator_type ? `${st.locator_type}="${st.locator_value}" ` : ""}
                        {st.value
                          ? `value="${
                              st.action === "fill" &&
                              st.locator_value.toLowerCase().includes("password")
                                ? "••••••"
                                : st.value
                            }" `
                          : ""}
                        {st.expected ? `expected="${st.expected}"` : ""}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
