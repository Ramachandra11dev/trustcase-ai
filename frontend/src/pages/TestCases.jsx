import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Eye, List, Play, RotateCcw, SkipForward } from "lucide-react";
import { api } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function TestCases({ runs, selectedRunId, onSelectRun, onRunsChanged }) {
  const [run, setRun] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("All");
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
        <PageHeader title="Test Cases" subtitle="Review, approve, and run generated test scenarios." />
        <EmptyState
          icon={List}
          title="No test run selected"
          description="Explore a website first to generate structured functional and edge-case tests."
          actionLabel="New Test"
          actionTo="/new-test"
        />
      </div>
    );
  }

  const cases = run.test_cases || [];
  const categories = ["All", ...Array.from(new Set(cases.map((c) => c.category)))];
  const filtered =
    categoryFilter === "All" ? cases : cases.filter((c) => c.category === categoryFilter);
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
        <EmptyState
          icon={List}
          title="No test cases yet"
          description="Generate scenarios from the explored pages to inspect and run them."
          actionLabel="Generate Test Cases"
          onAction={handleGenerate}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  categoryFilter === cat
                    ? "border-[#8875FF] bg-[#19162D] text-[#F5F5F7]"
                    : "border-[#222633] bg-transparent text-[#9299A8] hover:text-[#F5F5F7]"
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
                  <span className="font-mono text-[12px] text-[#9299A8]">{tc.test_code}</span>
                ),
              },
              {
                key: "title",
                label: "Test Name",
                render: (tc) => (
                  <div>
                    <p className="font-medium text-[#F5F5F7]">
                      {tc.title}
                      {tc.is_regression && (
                        <span className="ml-2 rounded bg-[#19162D] px-1.5 py-0.5 text-[10px] font-medium text-[#8875FF]">
                          REGRESSION
                        </span>
                      )}
                    </p>
                    {tc.priority_reason && (
                      <p className="mt-0.5 text-[11px] text-[#636A79] line-clamp-1">
                        {tc.priority_reason}
                      </p>
                    )}
                    {tc.expectation_uncertain && (
                      <p className="mt-0.5 text-[11px] text-[#D99B43]">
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
                  <span className="text-[12px] text-[#9299A8] whitespace-nowrap">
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
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setInspectCase(tc)}
                      className="rounded-md p-1.5 text-[#9299A8] hover:bg-[#1A1F2E] hover:text-[#F5F5F7]"
                      title="Inspect test case"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    {tc.approval_status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => setApproval(tc.id, "approved")}
                        className="rounded-md p-1.5 text-[#35B879] hover:bg-[#1A1F2E]"
                        title="Approve"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {tc.approval_status !== "skipped" && (
                      <button
                        type="button"
                        onClick={() => setApproval(tc.id, "skipped")}
                        className="rounded-md p-1.5 text-[#9299A8] hover:bg-[#1A1F2E] hover:text-[#F5F5F7]"
                        title="Skip"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => rerunOne(tc.id)}
                      className="rounded-md p-1.5 text-[#8875FF] hover:bg-[#1A1F2E]"
                      title="Rerun"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ),
              },
            ]}
            rows={filtered}
          />
        </div>
      )}

      {/* Minimal Test Details Modal */}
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
          <div className="space-y-5 text-[13px]">
            <p className="text-[#9299A8] leading-relaxed">{inspectCase.description}</p>
            {(inspectCase.test_objective || inspectCase.priority_reason || inspectCase.verification_method) && (
              <div className="rounded-lg border border-[#222633] bg-[#0D1018] p-3.5 space-y-1.5 text-[12px]">
                {inspectCase.test_objective && (
                  <p><span className="text-[#9299A8]">Objective:</span> <span className="text-[#F5F5F7]">{inspectCase.test_objective}</span></p>
                )}
                {inspectCase.verification_method && (
                  <p><span className="text-[#9299A8]">Verification:</span> <span className="text-[#F5F5F7]">{inspectCase.verification_method}</span></p>
                )}
                {inspectCase.priority_reason && (
                  <p><span className="text-[#9299A8]">Priority reason:</span> <span className="text-[#F5F5F7]">{inspectCase.priority_reason}</span></p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-[#222633] bg-[#0D1018] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
                  Preconditions
                </p>
                <p className="mt-1.5 text-[12px] text-[#F5F5F7]">{inspectCase.preconditions}</p>
              </div>
              <div className="rounded-lg border border-[#222633] bg-[#0D1018] p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
                  Expected Result
                </p>
                <p className="mt-1.5 text-[12px] text-[#F5F5F7]">{inspectCase.expected_result}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
                Steps ({inspectCase.steps?.length || 0})
              </p>
              <div className="divide-y divide-[#222633] rounded-lg border border-[#222633] bg-[#0D1018]">
                {(inspectCase.steps || []).map((st) => (
                  <div key={st.id} className="px-3.5 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#F5F5F7]">
                        {st.step_order}. {st.description}
                      </span>
                      <span className="font-mono text-[11px] text-[#8875FF]">{st.action}</span>
                    </div>
                    {(st.locator_value || st.value || st.expected) && (
                      <p className="mt-1 font-mono text-[11px] text-[#636A79]">
                        {st.locator_type ? `${st.locator_type}="${st.locator_value}" ` : ""}
                        {st.value
                          ? `value="${st.action === "fill" && st.locator_value.toLowerCase().includes("password") ? "••••••" : st.value}" `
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
