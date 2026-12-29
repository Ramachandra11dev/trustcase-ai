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
        <PageHeader title="Reports" subtitle="Summary analytics and exportable PDF & JSON test reports." />
        <EmptyState
          icon={BarChart2}
          title="No test run selected"
          description="Complete a test run to generate summaries and export PDF or JSON reports."
          actionLabel="New Test"
          actionTo="/new-test"
        />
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
    { name: "Passed", count: s.passed, color: "#35B879" },
    { name: "Failed", count: s.failed, color: "#E45B65" },
    { name: "Skipped", count: s.skipped, color: "#636A79" },
    { name: "Review", count: s.needs_review, color: "#D99B43" },
    { name: "Auto Error", count: s.automation_errors, color: "#8875FF" },
  ];

  const severityData = [
    { name: "Critical", count: report.bugs_by_severity.Critical || 0, color: "#E45B65" },
    { name: "High", count: report.bugs_by_severity.High || 0, color: "#D99B43" },
    { name: "Medium", count: report.bugs_by_severity.Medium || 0, color: "#8875FF" },
    { name: "Low", count: report.bugs_by_severity.Low || 0, color: "#636A79" },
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
              className="inline-flex items-center gap-2 rounded-lg border border-[#222633] bg-[#10141D] px-3.5 py-2 text-[13px] font-medium text-[#F5F5F7] transition-colors hover:bg-[#171C28]"
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </a>
            <a
              href={api.pdfReportUrl(report.run_id)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8875FF] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#7A66F5]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </a>
          </>
        }
      />

      {/* Minimal summary stats row */}
      <div className="grid grid-cols-2 gap-y-5 pb-7 mb-7 border-b border-[#222633] sm:grid-cols-5">
        <div className="pr-5 sm:border-r sm:border-[#222633]">
          <p className="text-[28px] font-semibold leading-none text-[#F5F5F7]">{s.total_tests}</p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Total Cases</p>
        </div>
        <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[28px] font-semibold leading-none text-[#F5F5F7]">{s.passed}</p>
            <span className="h-2 w-2 rounded-full bg-[#35B879]" />
          </div>
          <p className="mt-2 text-[12px] text-[#9299A8]">Passed</p>
        </div>
        <div className="pr-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <div className="flex items-center gap-2">
            <p className="text-[28px] font-semibold leading-none text-[#F5F5F7]">{s.failed}</p>
            <span className="h-2 w-2 rounded-full bg-[#E45B65]" />
          </div>
          <p className="mt-2 text-[12px] text-[#9299A8]">Failed</p>
        </div>
        <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
          <p className="text-[28px] font-semibold leading-none text-[#F5F5F7]">{s.skipped}</p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Skipped</p>
        </div>
        <div className="pr-5 sm:pl-5">
          <p className="text-[28px] font-semibold leading-none text-[#F5F5F7]">
            {s.has_executed_data === false ? "—" : `${s.success_rate}%`}
          </p>
          <p className="mt-2 text-[12px] text-[#9299A8]">
            {s.confirmed_bugs ?? 0} confirmed · {s.potential_bugs ?? 0} potential
          </p>
        </div>
      </div>

      {/* Coverage Strip */}
      <div className="mb-7 flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-[#9299A8]">
        <span>Pages explored: <strong className="text-[#F5F5F7]">{report.pages_discovered || 0}</strong></span>
        <span>User journeys: <strong className="text-[#F5F5F7]">{(report.user_journeys || []).length}</strong></span>
        <span>Automation errors: <strong className="text-[#F5F5F7]">{s.automation_errors || 0}</strong></span>
        <span>Execution time: <strong className="font-mono text-[#F5F5F7]">{report.duration_seconds}s</strong></span>
      </div>

      {/* Minimal Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mb-8">
        <div className="rounded-lg border border-[#222633] bg-[#10141D] p-5">
          <h2 className="mb-4 text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
            Test Pass / Fail Breakdown
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData} barSize={28}>
                <CartesianGrid stroke="#222633" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#636A79" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#636A79" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  contentStyle={{
                    backgroundColor: "#0D1018",
                    border: "1px solid #222633",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F5F5F7",
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {outcomeData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#222633] bg-[#10141D] p-5">
          <h2 className="mb-4 text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
            Bugs by Severity
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} barSize={32}>
                <CartesianGrid stroke="#222633" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#636A79" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#636A79" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  contentStyle={{
                    backgroundColor: "#0D1018",
                    border: "1px solid #222633",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F5F5F7",
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {severityData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-[#F5F5F7]">Test Summary</h2>
          <span className="text-[11px] font-mono text-[#636A79]">
            {report.ai_provider_used} ({report.ai_model_used})
          </span>
        </div>
        <DataTable
          columns={[
            {
              key: "test_code",
              label: "Test ID",
              render: (r) => (
                <span className="font-mono text-[12px] text-[#9299A8]">{r.test_code}</span>
              ),
            },
            {
              key: "test_title",
              label: "Test Name",
              render: (r) => <span className="font-medium text-[#F5F5F7]">{r.test_title}</span>,
            },
            {
              key: "category",
              label: "Category",
              render: (r) => <span className="text-[12px] text-[#9299A8]">{r.category}</span>,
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
                <span className="font-mono text-[12px] text-[#9299A8]">{r.duration_ms}ms</span>
              ),
            },
          ]}
          rows={report.results}
        />
      </div>

      {/* Real Measured Accuracy Evaluation */}
      {evaluation && evaluation.metrics.total_cases > 0 && (
        <div className="mt-8 space-y-4 pt-6 border-t border-[#222633]">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[14px] font-semibold text-[#F5F5F7]">
              Accuracy Evaluation
            </h2>
            <span className="text-[11px] text-[#636A79]">{evaluation.note}</span>
          </div>

          <div className="grid grid-cols-2 gap-y-5 pb-6 border-b border-[#222633] sm:grid-cols-5">
            <div className="pr-5 sm:border-r sm:border-[#222633]">
              <p className="text-[22px] font-semibold text-[#F5F5F7]">
                {evaluation.metrics.execution_success_rate}%
              </p>
              <p className="mt-1.5 text-[11px] text-[#9299A8]">Exec Success Rate</p>
            </div>
            <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
              <p className="text-[22px] font-semibold text-[#F5F5F7]">
                {evaluation.metrics.test_generation_relevance}%
              </p>
              <p className="mt-1.5 text-[11px] text-[#9299A8]">Test Relevance</p>
            </div>
            <div className="pr-5 sm:px-5 sm:border-r sm:border-[#222633]">
              <p className="text-[22px] font-semibold text-[#F5F5F7]">
                {evaluation.metrics.bug_reproducibility_rate}%
              </p>
              <p className="mt-1.5 text-[11px] text-[#9299A8]">Bug Reproducibility</p>
            </div>
            <div className="pl-5 sm:px-5 sm:border-r sm:border-[#222633]">
              <p className="text-[22px] font-semibold text-[#F5F5F7]">
                {evaluation.is_controlled_demo ? `${evaluation.metrics.precision}%` : "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-[#9299A8]">Precision</p>
            </div>
            <div className="pr-5 sm:pl-5">
              <p className="text-[22px] font-semibold text-[#F5F5F7]">
                {evaluation.is_controlled_demo ? `${evaluation.metrics.recall}%` : "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-[#9299A8]">Recall</p>
            </div>
          </div>

          {evaluation.is_controlled_demo && evaluation.defect_breakdown.length > 0 && (
            <DataTable
              columns={[
                {
                  key: "defect_key",
                  label: "Planted Defect",
                  render: (d) => <span className="font-medium text-[#F5F5F7]">{d.label}</span>,
                },
                {
                  key: "planted_active",
                  label: "Active",
                  render: (d) => (
                    <span className="text-[12px] text-[#9299A8]">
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
                    <span className="font-mono text-[12px] text-[#9299A8]">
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
