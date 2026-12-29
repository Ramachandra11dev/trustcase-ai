import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Compass, RefreshCw } from "lucide-react";
import { api, assetUrl } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { PageHeader } from "../components/PageHeader";
import { RunSubNav } from "../components/RunSubNav";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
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
        <PageHeader title="Exploration" subtitle="Inspect discovered pages, elements, navigation map, and screenshots." />
        <EmptyState
          icon={Compass}
          title="No test run selected"
          description="Start a new website test to watch TRUSTCASE AI explore pages and build a site map."
          actionLabel="New Test"
          actionTo="/new-test"
        />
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
              <RefreshCw className={`h-3.5 w-3.5 ${run.status === "exploring" ? "animate-spin" : ""}`} />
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
      {run.error_message && <Notification type="error" message={run.error_message} className="mb-5" />}

      {/* Minimal status & metrics row */}
      <div className="grid grid-cols-2 gap-y-5 pb-5 border-b border-[#222633] sm:grid-cols-4">
        <div className="pr-6 sm:border-r sm:border-[#222633]">
          <div className="mt-1">
            <StatusBadge value={run.status} />
          </div>
          <p className="mt-2 text-[12px] text-[#9299A8]">{run.current_phase}</p>
        </div>
        <div className="pl-6 sm:px-6 sm:border-r sm:border-[#222633]">
          <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">{pages.length}</p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Pages Discovered</p>
        </div>
        <div className="pr-6 sm:px-6 sm:border-r sm:border-[#222633]">
          <p className="text-[24px] font-semibold leading-none text-[#F5F5F7]">{totalElements}</p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Elements Identified</p>
        </div>
        <div className="pl-6 sm:pl-6">
          <p className="text-[24px] font-semibold leading-none font-mono text-[#F5F5F7]">
            {(run.navigation_edges || []).length}
          </p>
          <p className="mt-2 text-[12px] text-[#9299A8]">Navigation Edges</p>
        </div>
      </div>

      {/* Thin progress line + Stop Reason */}
      <div className="h-[2px] w-full bg-[#181C28]">
        <div
          className="h-full bg-[#8875FF] transition-all duration-300"
          style={{ width: `${run.progress_percent}%` }}
        />
      </div>
      <p className="mb-6 mt-2 text-[12px] text-[#9299A8]">
        {run.exploration_stop_reason || run.current_action}
      </p>

      {/* Main split: Discovered Pages list + Screenshot Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Discovered Pages ({pages.length})
            </h2>
          </div>
          {pages.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12px] text-[#9299A8]">
              Waiting for pages to be discovered...
            </p>
          ) : (
            <div className="divide-y divide-[#222633] max-h-[420px] overflow-y-auto">
              {pages.map((p) => {
                const isActive = activePage?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPageId(p.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isActive ? "bg-[#19162D]" : "hover:bg-[#141925]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium capitalize text-[#F5F5F7]">
                        {p.page_type.replace(/_/g, " ")}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-[#636A79]">d{p.depth ?? 0}</span>
                        <span className={p.http_status >= 400 ? "text-[#E45B65]" : "text-[#35B879]"}>
                          {p.http_status || "?"}
                        </span>
                      </div>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#9299A8]">{p.url}</p>
                    <p className="mt-1 text-[11px] text-[#636A79]">
                      {p.forms_count} forms · {p.buttons_count} buttons · {p.inputs_count} inputs
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Screenshot & Elements */}
        <div className="lg:col-span-2 space-y-5">
          <div className="overflow-hidden rounded-lg border border-[#222633] bg-[#10141D]">
            {activePage ? (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-[#222633] px-4 py-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-[13px] font-medium text-[#F5F5F7]">
                      {activePage.title || activePage.url}
                    </h2>
                    <p className="truncate text-[11px] text-[#9299A8]">{activePage.url}</p>
                  </div>
                  <StatusBadge value={activePage.http_status >= 400 ? "failed" : "passed"} />
                </div>
                {activePage.screenshot_path ? (
                  <img
                    src={assetUrl(activePage.screenshot_path)}
                    alt={`Screenshot of ${activePage.url}`}
                    className="w-full max-h-[340px] bg-[#080A10] object-cover object-top"
                  />
                ) : (
                  <div className="py-16 text-center text-[12px] text-[#9299A8]">
                    No screenshot captured.
                  </div>
                )}
              </>
            ) : (
              <div className="py-20 text-center text-[13px] text-[#9299A8]">
                Select a page to preview its browser screenshot.
              </div>
            )}
          </div>

          {activePage && activePage.elements?.length > 0 && (
            <div className="rounded-lg border border-[#222633] bg-[#10141D] p-4">
              <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
                Identified Elements ({activePage.elements.length})
              </h3>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {activePage.elements.slice(0, 32).map((el) => (
                  <span
                    key={el.id}
                    className="rounded border border-[#222633] bg-[#0D1018] px-2 py-1 text-[11px] text-[#9299A8]"
                  >
                    <span className="text-[#F5F5F7] font-medium">{el.element_type}:</span>{" "}
                    {el.label || el.text || el.name_attr || el.selector}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Relationships Map */}
      {run.navigation_edges?.length > 0 && (
        <div className="mt-6 rounded-lg border border-[#222633] bg-[#10141D]">
          <div className="border-b border-[#222633] px-4 py-3">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
              Navigation Map ({run.navigation_edges.length} edges)
            </h2>
          </div>
          <div className="divide-y divide-[#222633] max-h-52 overflow-y-auto">
            {run.navigation_edges.slice(0, 24).map((ed, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2 px-4 py-2 text-[11px] font-mono">
                <span className="text-[#9299A8] truncate max-w-[240px]">{ed.from_url}</span>
                <span className="text-[#8875FF]">→</span>
                <span className="text-[#F5F5F7] truncate max-w-[240px]">{ed.to_url}</span>
                {ed.label && <span className="text-[#636A79]">({ed.label})</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Activity Timeline */}
      <div className="mt-6 rounded-lg border border-[#222633] bg-[#10141D]">
        <div className="border-b border-[#222633] px-4 py-3">
          <h2 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#9299A8]">
            Activity Timeline
          </h2>
        </div>
        <div className="divide-y divide-[#222633] max-h-64 overflow-y-auto">
          {(run.run_logs || []).length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-[#9299A8]">
              No exploration logs yet.
            </p>
          ) : (
            run.run_logs.map((lg) => (
              <div key={lg.id} className="flex items-start gap-3 px-4 py-2.5 text-[12px]">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    lg.level === "error"
                      ? "bg-[#E45B65]"
                      : lg.level === "warning"
                        ? "bg-[#D99B43]"
                        : lg.level === "success"
                          ? "bg-[#35B879]"
                          : "bg-[#8875FF]"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-[#F5F5F7]">{lg.agent}</span>
                  <span className="mx-1.5 text-[#636A79]">·</span>
                  <span className="text-[#9299A8]">{lg.message}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
