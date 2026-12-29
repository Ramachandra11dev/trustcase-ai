import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { api } from "./services/api";
import { AppLayout } from "./layouts/AppLayout";
import { Dashboard } from "./pages/Dashboard";
import { Projects } from "./pages/Projects";
import { NewTest } from "./pages/NewTest";
import { TestRuns } from "./pages/TestRuns";
import { Exploration } from "./pages/Exploration";
import { TestCases } from "./pages/TestCases";
import { LiveExecution } from "./pages/LiveExecution";
import { BugReports } from "./pages/BugReports";
import { Retesting } from "./pages/Retesting";
import { Reports } from "./pages/Reports";
import { Settings } from "./pages/Settings";

export default function App() {
  const [health, setHealth] = useState(null);
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadRunsAndHealth = useCallback(async () => {
    try {
      const [h, r] = await Promise.all([api.health(), api.listRuns()]);
      setHealth(h);
      setRuns(r);
      setSelectedRunId((prev) => {
        if (prev && r.some((x) => x.id === prev)) return prev;
        return r[0]?.id || null;
      });
    } catch {
      setHealth({ status: "degraded", is_mock_ai: true, version: "1.0.0" });
    }
  }, []);

  useEffect(() => {
    loadRunsAndHealth();
  }, [loadRunsAndHealth, refreshTick]);

  const handleRunCreated = async (runId) => {
    setSelectedRunId(runId);
    await loadRunsAndHealth();
    setRefreshTick((t) => t + 1);
  };

  const bumpRefresh = () => setRefreshTick((t) => t + 1);

  return (
    <BrowserRouter>
      <AppLayout runs={runs} onSelectRun={setSelectedRunId}>
        <Routes>
          <Route
            path="/"
            element={
              <Dashboard onSelectRun={setSelectedRunId} refreshTrigger={refreshTick} />
            }
          />
          <Route
            path="/projects"
            element={<Projects onSelectRun={setSelectedRunId} />}
          />
          <Route path="/new-test" element={<NewTest onRunCreated={handleRunCreated} />} />
          <Route path="/test-runs" element={<TestRuns onSelectRun={setSelectedRunId} />} />
          <Route
            path="/exploration"
            element={
              <Exploration
                runs={runs}
                selectedRunId={selectedRunId}
                onSelectRun={setSelectedRunId}
                onRunsChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/test-cases"
            element={
              <TestCases
                runs={runs}
                selectedRunId={selectedRunId}
                onSelectRun={setSelectedRunId}
                onRunsChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/execution"
            element={
              <LiveExecution
                runs={runs}
                selectedRunId={selectedRunId}
                onSelectRun={setSelectedRunId}
                onRunsChanged={bumpRefresh}
              />
            }
          />
          <Route path="/bugs" element={<BugReports onRunsChanged={bumpRefresh} />} />
          <Route path="/retesting" element={<Retesting onRunsChanged={bumpRefresh} />} />
          <Route
            path="/reports"
            element={
              <Reports
                runs={runs}
                selectedRunId={selectedRunId}
                onSelectRun={setSelectedRunId}
              />
            }
          />
          <Route path="/settings" element={<Settings health={health} />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}
