import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Compass, RefreshCw } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { StatCard } from "../components/StatCard";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

export function Exploration({ runs, selectedRunId, onSelectRun, onRunsChanged }) {
  const [run, setRun] = useState(null);
  const [selectedPageId, setSelectedPageId] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [loading, setLoading] = useState(true);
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
      setSelectedPageId((prev) =>
        prev && data.discovered_pages?.some((p) => p.id === prev)
          ? prev
          : data.discovered_pages?.[0]?.id || null
      );
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedPageId(null);
    setLoading(true);
    loadRun();
  }, [selectedRunId]);

  const isBusy = run && ["exploring", "generating_tests"].includes(run.status);
  usePolling(loadRun, 1500, Boolean(selectedRunId && isBusy));

  const triggerExplore = async () => {
    setActionBusy(true);
    try {
      await api.exploreRun(selectedRunId);
      await loadRun();
      onRunsChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const triggerPlan = async () => {
    setActionBusy(true);
    try {
      await api.generateTests(selectedRunId);
      await loadRun();
      onRunsChanged?.();
      setTimeout(() => navigate("/test-cases"), 500);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading exploration..." />;

  if (!selectedRunId || !run) {
    return (
      <div>
        <PageHeader
          title="Exploration"
          subtitle="Inspect discovered pages, elements, navigation map, and screenshots."
        />
        <div className="tc-card">
          <EmptyState
            icon={Compass}
            title="No test run selected"
            description="Start a new website test to watch TRUSTCASE AI explore pages and build a site map."
            actionLabel="New Test"
            actionTo="/new-test"
          />
        </div>
      </div>
    );
  }

  const pages = run.discovered_pages || [];
  const activePage = pages.find((p) => p.id === selectedPageId) || pages[0];
  const totalElements = pages.reduce(
    (s, p) => s + p.forms_count + p.buttons_count + p.inputs_count + p.links_count,
    0
  );

  return (
    <div>
      <RunSubNav run={run} runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />

      <PageHeader
        title="Exploration"
        subtitle={`${run.project.url} · Mode: ${(run.testing_depth || "deep").toUpperCase()}`}
        actions={
          <>
            <Button variant="secondary" onClick={triggerExplore} disabled={actionBusy || isBusy}>
              <RefreshCw
                className={`h-3.5 w-3.5 ${run.status === "exploring" ? "animate-spin" : ""}`}
              />
              <span>{pages.length > 0 ? "Re-explore" : "Run Explorer"}</span>
            </Button>
            <Button onClick={triggerPlan} disabled={actionBusy || isBusy || pages.length === 0}>
              <span>Generate Test Cases</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      {error && <Notification type="error" message={error} className="mb-5" />}
      {run.error_message && (
        <Notification type="error" message={run.error_message} className="mb-5" />
      )}

      <div className="grid grid-cols-2 gap-3.5 mb-5 sm:grid-cols-4">
        <div className="tc-card-soft p-4 flex flex-col justify-between">
          <p className="text-[12px] font-medium text-[#778196]">Status</p>
          <div className="mt-2">
            <StatusBadge value={run.status} />
          </div>
          <p className="mt-2 text-[11px] text-[#98A2B3] truncate">{run.current_phase}</p>
        </div>
        <StatCard label="Pages Discovered" value={pages.length} dotColor="bg-[#4F8DF7]" />
        <StatCard label="Elements Identified" value={totalElements} dotColor="bg-[#6855D9]" />
        <StatCard
          label="Navigation Edges"
          value={(run.navigation_edges || []).length}
          dotColor="bg-[#16A36A]"
        />
      </div>

      {/* Slim progress bar + stop reason */}
      <div className="mb-6 rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] p-3.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
          <div
            className="h-full rounded-full bg-[#4F8DF7] transition-all duration-300"
            style={{ width: `${run.progress_percent}%` }}
          />
        </div>
        <p className="mt-2 text-[12px] text-[#778196]">
          {run.exploration_stop_reason || run.current_action}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="tc-card overflow-hidden">
          <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
              Discovered Pages ({pages.length})
            </h2>
          </div>
          {pages.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12px] text-[#778196]">
              Waiting for pages to be discovered...
            </p>
          ) : (
            <div className="divide-y divide-[#EEF2F7] max-h-[420px] overflow-y-auto">
              {pages.map((p) => {
                const isActive = activePage?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPageId(p.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isActive ? "bg-[#F4F1FD]" : "hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold capitalize text-[#172033]">
                        {p.page_type.replace(/_/g, " ")}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-[#98A2B3]">d{p.depth ?? 0}</span>
                        <span
                          className={
                            p.http_status >= 400
                              ? "text-[#DC4C5A] font-semibold"
                              : "text-[#16A36A] font-semibold"
                          }
                        >
                          {p.http_status || "?"}
                        </span>
                      </div>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#778196]">{p.url}</p>
                    <p className="mt-1 text-[11px] text-[#98A2B3]">
                      {p.forms_count} forms · {p.buttons_count} buttons · {p.inputs_count} inputs
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div className="tc-card overflow-hidden">
            {activePage ? (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-[#E8ECF2] px-4 py-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-[13px] font-semibold text-[#172033]">
                      {activePage.title || activePage.url}
                    </h2>
                    <p className="truncate text-[11px] text-[#778196]">{activePage.url}</p>
                  </div>
                  <StatusBadge value={activePage.http_status >= 400 ? "failed" : "passed"} />
                </div>
                {activePage.screenshot_path ? (
                  <img
                    src={assetUrl(activePage.screenshot_path)}
                    alt={`Screenshot of ${activePage.url}`}
                    className="w-full max-h-[360px] bg-[#F8FAFC] object-cover object-top"
                  />
                ) : (
                  <div className="py-16 text-center text-[12px] text-[#778196]">
                    No screenshot captured.
                  </div>
                )}
              </>
            ) : (
              <div className="py-20 text-center text-[13px] text-[#778196]">
                Select a page to preview its browser screenshot.
              </div>
            )}
          </div>

          {activePage && activePage.elements?.length > 0 && (
            <div className="tc-card p-4">
              <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
                Identified Elements ({activePage.elements.length})
              </h3>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {activePage.elements.slice(0, 32).map((el) => (
                  <span
                    key={el.id}
                    className="rounded-full border border-[#E8ECF2] bg-[#F8FAFC] px-2.5 py-1 text-[11px] text-[#778196]"
                  >
                    <span className="text-[#172033] font-medium">{el.element_type}:</span>{" "}
                    {el.label || el.text || el.name_attr || el.selector}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {run.navigation_edges?.length > 0 && (
        <div className="tc-card mt-5 overflow-hidden">
          <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
              Navigation Map ({run.navigation_edges.length} edges)
            </h2>
          </div>
          <div className="divide-y divide-[#EEF2F7] max-h-52 overflow-y-auto">
            {run.navigation_edges.slice(0, 24).map((ed, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center gap-2 px-4 py-2 text-[11px] font-mono"
              >
                <span className="text-[#778196] truncate max-w-[240px]">{ed.from_url}</span>
                <span className="text-[#6855D9] font-semibold">→</span>
                <span className="text-[#172033] truncate max-w-[240px]">{ed.to_url}</span>
                {ed.label && <span className="text-[#98A2B3]">({ed.label})</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tc-card mt-5 overflow-hidden">
        <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#778196]">
            Activity Timeline
          </h2>
        </div>
        <div className="divide-y divide-[#EEF2F7] max-h-64 overflow-y-auto">
          {(run.run_logs || []).length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-[#778196]">
              No exploration logs yet.
            </p>
          ) : (
            run.run_logs.map((lg) => (
              <div key={lg.id} className="flex items-start gap-3 px-4 py-2.5 text-[12px]">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    lg.level === "error"
                      ? "bg-[#DC4C5A]"
                      : lg.level === "warning"
                        ? "bg-[#D99024]"
                        : lg.level === "success"
                          ? "bg-[#16A36A]"
                          : "bg-[#4F8DF7]"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[#172033]">{lg.agent}</span>
                  <span className="mx-1.5 text-[#98A2B3]">·</span>
                  <span className="text-[#778196]">{lg.message}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
