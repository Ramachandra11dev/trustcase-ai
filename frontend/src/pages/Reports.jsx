import { useEffect, useState } from "react";
import { BarChart2, Download, FileJson } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { StatCard } from "../components/StatCard";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function Reports({ runs, selectedRunId, onSelectRun }) {
  const [report, setReport] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedRunId) return;
    setLoading(true);
    Promise.all([api.getReport(selectedRunId), api.getEvaluation(selectedRunId).catch(() => null)])
      .then(([d, ev]) => {
        setReport(d);
        setEvaluation(ev);
        setError("");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [selectedRunId]);

  if (!selectedRunId) {
    return (
      <div>
        <PageHeader
          title="Reports"
          subtitle="Summary analytics and exportable PDF & JSON test reports."
        />
        <div className="tc-card">
          <EmptyState
            icon={BarChart2}
            title="No test run selected"
            description="Complete a test run to generate summaries and export PDF or JSON reports."
            actionLabel="New Test"
            actionTo="/new-test"
          />
        </div>
      </div>
    );
  }

  if (loading || !report) {
    return error ? (
      <Notification type="error" message={error} />
    ) : (
      <LoadingState label="Generating report summary..." />
    );
  }

  const s = report.summary;
  const outcomeData = [
    { name: "Passed", count: s.passed, color: "#16A36A" },
    { name: "Failed", count: s.failed, color: "#DC4C5A" },
    { name: "Skipped", count: s.skipped, color: "#98A2B3" },
    { name: "Review", count: s.needs_review, color: "#D99024" },
    { name: "Auto Error", count: s.automation_errors, color: "#6855D9" },
  ];

  const severityData = [
    { name: "Critical", count: report.bugs_by_severity.Critical || 0, color: "#DC4C5A" },
    { name: "High", count: report.bugs_by_severity.High || 0, color: "#D99024" },
    { name: "Medium", count: report.bugs_by_severity.Medium || 0, color: "#6855D9" },
    { name: "Low", count: report.bugs_by_severity.Low || 0, color: "#98A2B3" },
  ];

  return (
    <div>
      <RunSubNav run={report} runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />

      <PageHeader
        title={`Report · Run #${report.run_id}`}
        subtitle={`${report.project_name} · ${report.project_url} · ${report.duration_seconds}s`}
        actions={
          <>
            <a
              href={api.jsonReportUrl(report.run_id)}
              className="tc-pill-secondary inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-[#172033] transition-all duration-[180ms] active:scale-[0.97]"
            >
              <FileJson className="h-3.5 w-3.5 text-[#778196]" />
              <span>Export JSON</span>
            </a>
            <a
              href={api.pdfReportUrl(report.run_id)}
              className="tc-pill-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white transition-all duration-[180ms] active:scale-[0.97]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </a>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 mb-5 sm:grid-cols-5">
        <StatCard label="Total Cases" value={s.total_tests} />
        <StatCard label="Passed" value={s.passed} dotColor="bg-[#16A36A]" />
        <StatCard label="Failed" value={s.failed} dotColor="bg-[#DC4C5A]" />
        <StatCard label="Skipped" value={s.skipped} dotColor="bg-[#98A2B3]" />
        <StatCard
          label="Success Rate"
          value={s.has_executed_data === false ? "—" : `${s.success_rate}%`}
          sublabel={`${s.confirmed_bugs ?? 0} confirmed · ${s.potential_bugs ?? 0} potential`}
        />
      </div>

      {/* Coverage Strip */}
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] px-4 py-3 text-[12px] text-[#778196]">
        <span>
          Pages explored: <strong className="text-[#172033]">{report.pages_discovered || 0}</strong>
        </span>
        <span>
          User journeys:{" "}
          <strong className="text-[#172033]">{(report.user_journeys || []).length}</strong>
        </span>
        <span>
          Automation errors:{" "}
          <strong className="text-[#172033]">{s.automation_errors || 0}</strong>
        </span>
        <span>
          Execution time:{" "}
          <strong className="font-mono text-[#172033]">{report.duration_seconds}s</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 mb-7">
        <div className="tc-card p-5">
          <h2 className="mb-4 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
            Test Pass / Fail Breakdown
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData} barSize={28}>
                <CartesianGrid stroke="#EEF2F7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#98A2B3" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#98A2B3" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(79, 141, 247, 0.05)" }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E8ECF2",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#172033",
                    boxShadow: "0 8px 24px -6px rgba(23,32,51,0.12)",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {outcomeData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tc-card p-5">
          <h2 className="mb-4 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
            Bugs by Severity
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} barSize={32}>
                <CartesianGrid stroke="#EEF2F7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#98A2B3" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#98A2B3" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(104, 85, 217, 0.05)" }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E8ECF2",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#172033",
                    boxShadow: "0 8px 24px -6px rgba(23,32,51,0.12)",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#172033]">Test Summary</h2>
          <span className="rounded-full border border-[#E8ECF2] bg-[#FFFFFF] px-3 py-1 text-[11px] font-mono text-[#778196]">
            {report.ai_provider_used} ({report.ai_model_used})
          </span>
        </div>
        <DataTable
          columns={[
            {
              key: "test_code",
              label: "Test ID",
              render: (r) => (
                <span className="font-mono text-[12px] font-medium text-[#6855D9]">
                  {r.test_code}
                </span>
              ),
            },
            {
              key: "test_title",
              label: "Test Name",
              render: (r) => <span className="font-medium text-[#172033]">{r.test_title}</span>,
            },
            {
              key: "category",
              label: "Category",
              render: (r) => <span className="text-[12px] text-[#778196]">{r.category}</span>,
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
                <span className="font-mono text-[12px] text-[#98A2B3]">{r.duration_ms}ms</span>
              ),
            },
          ]}
          rows={report.results}
        />
      </div>

      {evaluation && evaluation.metrics.total_cases > 0 && (
        <div className="mt-8 space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[15px] font-semibold text-[#172033]">Accuracy Evaluation</h2>
            <span className="text-[11px] text-[#778196]">{evaluation.note}</span>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
            <StatCard
              label="Exec Success Rate"
              value={`${evaluation.metrics.execution_success_rate}%`}
            />
            <StatCard
              label="Test Relevance"
              value={`${evaluation.metrics.test_generation_relevance}%`}
            />
            <StatCard
              label="Reproducibility"
              value={`${evaluation.metrics.bug_reproducibility_rate}%`}
            />
            <StatCard
              label="Precision"
              value={evaluation.is_controlled_demo ? `${evaluation.metrics.precision}%` : "—"}
            />
            <StatCard
              label="Recall"
              value={evaluation.is_controlled_demo ? `${evaluation.metrics.recall}%` : "—"}
            />
          </div>

          {evaluation.is_controlled_demo && evaluation.defect_breakdown.length > 0 && (
            <DataTable
              columns={[
                {
                  key: "defect_key",
                  label: "Planted Defect",
                  render: (d) => <span className="font-medium text-[#172033]">{d.label}</span>,
                },
                {
                  key: "planted_active",
                  label: "Active",
                  render: (d) => (
                    <span className="text-[12px] text-[#778196]">
                      {d.planted_active ? "Yes" : "Fixed"}
                    </span>
                  ),
                },
                {
                  key: "outcome",
                  label: "Evaluation Outcome",
                  render: (d) => <StatusBadge value={d.outcome} />,
                },
                {
                  key: "bug_codes",
                  label: "Bug ID",
                  align: "right",
                  render: (d) => (
                    <span className="font-mono text-[12px] text-[#778196]">
                      {d.bug_codes.length ? d.bug_codes.join(", ") : "—"}
                    </span>
                  ),
                },
              ]}
              rows={evaluation.defect_breakdown.map((d) => ({ ...d, id: d.defect_key }))}
            />
          )}
        </div>
      )}
    </div>
  );
}
