// In production on Vercel, set VITE_API_BASE_URL to your Render backend URL
// (e.g., https://trustcase-ai-backend.onrender.com).
// Locally, leaving it empty lets Vite's proxy forward /api and /screenshots to :8000.
export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");

const BASE = `${API_ORIGIN}/api`;

/** Resolve backend-hosted asset URLs such as /screenshots/*.png safely. */
export function assetUrl(path) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_ORIGIN}${normalized}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.detail || err.message || message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  health: () => request("/health"),
  depthProfiles: () => request("/depth-profiles"),
  dashboard: () => request("/dashboard"),
  resetDashboard: () => request("/dashboard/reset", { method: "POST" }),
  listProjects: () => request("/projects"),
  createProject: (payload) =>
    request("/projects", { method: "POST", body: JSON.stringify(payload) }),
  listRuns: () => request("/test-runs"),
  getRun: (runId) => request(`/test-runs/${runId}`),
  createRun: (payload) =>
    request("/test-runs", { method: "POST", body: JSON.stringify(payload) }),
  exploreRun: (runId) =>
    request(`/test-runs/${runId}/explore`, { method: "POST" }),
  generateTests: (runId) =>
    request(`/test-runs/${runId}/generate-tests`, { method: "POST" }),
  executeRun: (runId) =>
    request(`/test-runs/${runId}/execute`, { method: "POST" }),
  runAll: (runId) =>
    request(`/test-runs/${runId}/run-all`, { method: "POST" }),
  pauseRun: (runId) =>
    request(`/test-runs/${runId}/pause`, { method: "POST" }),
  resumeRun: (runId) =>
    request(`/test-runs/${runId}/resume`, { method: "POST" }),
  cancelRun: (runId) =>
    request(`/test-runs/${runId}/cancel`, { method: "POST" }),
  getRunResults: (runId) => request(`/test-runs/${runId}/results`),
  updateTestCase: (id, payload) =>
    request(`/test-cases/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  rerunTestCase: (id) =>
    request(`/test-cases/${id}/rerun`, { method: "POST" }),
  listBugs: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null)
    ).toString();
    return request(`/bugs${qs ? `?${qs}` : ""}`);
  },
  getBug: (bugId) => request(`/bugs/${bugId}`),
  updateBug: (bugId, payload) =>
    request(`/bugs/${bugId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  retestBug: (bugId) =>
    request(`/bugs/${bugId}/retest`, { method: "POST" }),
  listRetests: () => request("/retests"),
  getEvaluation: (runId) => request(`/evaluation/${runId}`),
  getReport: (runId) => request(`/reports/${runId}`),
  jsonReportUrl: (runId) => `${BASE}/reports/${runId}/export/json`,
  pdfReportUrl: (runId) => `${BASE}/reports/${runId}/export/pdf`,
};
