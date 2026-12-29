import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { FormField, Input, Select } from "../components/FormField";
import { Notification } from "../components/Notification";

const PREFS_KEY = "trustcase_ui_prefs";

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  } catch {
    return {};
  }
}

function SettingRow({ label, description, children }) {
  return (
    <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
      <div className="max-w-md">
        <p className="text-[13px] font-medium text-[#F5F5F7]">{label}</p>
        {description && (
          <p className="mt-0.5 text-[12px] text-[#9299A8]">{description}</p>
        )}
      </div>
      <div className="shrink-0 sm:w-56">{children}</div>
    </div>
  );
}

export function Settings({ health }) {
  const initial = loadPrefs();
  const [defaultTarget, setDefaultTarget] = useState(
    initial.defaultTarget || "http://127.0.0.1:3000"
  );
  const [pollInterval, setPollInterval] = useState(initial.pollInterval || "1500");
  const [savedMsg, setSavedMsg] = useState("");

  const savePrefs = () => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ defaultTarget: defaultTarget.trim(), pollInterval })
    );
    setSavedMsg("Preferences saved locally in your browser.");
    setTimeout(() => setSavedMsg(""), 3000);
  };

  return (
    <div className="max-w-[760px] space-y-8">
      <PageHeader
        title="Settings"
        subtitle="AI provider status, browser automation defaults, and application information."
      />

      {savedMsg && (
        <Notification type="success" message={savedMsg} onDismiss={() => setSavedMsg("")} />
      )}

      {/* AI Provider Configuration */}
      <section className="rounded-lg border border-[#222633] bg-[#10141D]">
        <div className="border-b border-[#222633] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#F5F5F7]">
            AI Provider Configuration
          </h2>
          <p className="mt-0.5 text-[12px] text-[#9299A8]">
            Managed via environment variables in <code className="font-mono text-[#F5F5F7]">backend/.env</code> (API keys are never exposed to the browser).
          </p>
        </div>
        <div className="divide-y divide-[#222633] px-5">
          <SettingRow
            label="Active Provider"
            description="Automatically uses the local deterministic planner when no API key is set."
          >
            <div className="sm:text-right">
              <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${health?.status === "ok" ? "text-[#35B879]" : "text-[#E45B65]"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${health?.status === "ok" ? "bg-[#35B879]" : "bg-[#E45B65]"}`} />
                {health?.status === "ok" ? "Online" : "Offline"}
              </span>
              <p className="mt-1 font-mono text-[12px] text-[#F5F5F7]">
                {health?.ai_provider || "unknown"}
              </p>
            </div>
          </SettingRow>
          <SettingRow label="Reasoning Model" description="Complex test planning & bug analysis (AI_REASONING_MODEL).">
            <p className="font-mono text-[12px] text-[#9299A8] sm:text-right">
              {health?.reasoning_model || health?.ai_model || "—"}
            </p>
          </SettingRow>
          <SettingRow label="Fast Model" description="Simpler structured tasks (AI_FAST_MODEL).">
            <p className="font-mono text-[12px] text-[#9299A8] sm:text-right">
              {health?.fast_model || "—"}
            </p>
          </SettingRow>
          <SettingRow label="Bug Verification" description="Re-runs failed tests in a fresh Chromium context before confirming.">
            <p className="text-[12px] text-[#35B879] sm:text-right">
              {health?.verify_bug_on_failure === false ? "Disabled" : "Enabled (2-run confirm)"}
            </p>
          </SettingRow>
          <SettingRow
            label="Mode"
            description="Set AI_PROVIDER=gemini or openai and AI_API_KEY in backend/.env to enable a live LLM."
          >
            <p className="text-[12px] text-[#F5F5F7] sm:text-right">
              {health?.is_mock_ai ? "Local Deterministic Planner" : "Live LLM API"}
            </p>
          </SettingRow>
        </div>
      </section>

      {/* Testing Preferences */}
      <section className="rounded-lg border border-[#222633] bg-[#10141D]">
        <div className="border-b border-[#222633] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#F5F5F7]">
            Testing Preferences
          </h2>
          <p className="mt-0.5 text-[12px] text-[#9299A8]">
            Local UI preferences stored in your browser.
          </p>
        </div>
        <div className="divide-y divide-[#222633] px-5">
          <SettingRow
            label="Default Demo URL"
            description="Reference target URL used for local verification."
          >
            <FormField htmlFor="pref-url">
              <Input
                id="pref-url"
                value={defaultTarget}
                onChange={(e) => setDefaultTarget(e.target.value)}
              />
            </FormField>
          </SettingRow>
          <SettingRow
            label="Live Polling Interval"
            description="Refresh rate while exploration or execution is active."
          >
            <Select
              value={pollInterval}
              onChange={(e) => setPollInterval(e.target.value)}
              aria-label="Live polling interval"
            >
              <option value="1000">1.0 second</option>
              <option value="1500">1.5 seconds</option>
              <option value="3000">3.0 seconds</option>
            </Select>
          </SettingRow>
        </div>
        <div className="flex justify-end border-t border-[#222633] px-5 py-3.5">
          <Button size="sm" onClick={savePrefs}>
            Save Preferences
          </Button>
        </div>
      </section>

      {/* Browser Settings & Safety */}
      <section className="rounded-lg border border-[#222633] bg-[#10141D]">
        <div className="border-b border-[#222633] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#F5F5F7]">
            Browser &amp; Safety Settings
          </h2>
          <p className="mt-0.5 text-[12px] text-[#9299A8]">
            Configured in <code className="font-mono text-[#F5F5F7]">backend/app/config.py</code> and <code className="font-mono text-[#F5F5F7]">backend/app/browser/safety.py</code>.
          </p>
        </div>
        <div className="divide-y divide-[#222633] px-5 text-[12px]">
          <SettingRow
            label="Browser Engine"
            description="Playwright tries bundled Chromium first, then Google Chrome / Edge."
          >
            <p className="text-[#F5F5F7] sm:text-right">Chromium (headless)</p>
          </SettingRow>
          <SettingRow
            label="Crawl Limits"
            description="Default hard caps to prevent runaway exploration."
          >
            <p className="font-mono text-[#9299A8] sm:text-right">12 pages · 90s</p>
          </SettingRow>
          <SettingRow
            label="Safety Policy"
            description="Same-origin only, password redaction, and destructive action blocking."
          >
            <p className="text-[#35B879] sm:text-right">Enforced</p>
          </SettingRow>
        </div>
      </section>

      {/* Application Information */}
      <section className="rounded-lg border border-[#222633] bg-[#10141D]">
        <div className="border-b border-[#222633] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#F5F5F7]">
            Application Information
          </h2>
        </div>
        <div className="divide-y divide-[#222633] px-5 text-[12px]">
          <SettingRow label="Product" description="IM-02 · Autonomous AI QA Engineer">
            <p className="font-medium text-[#F5F5F7] sm:text-right">TRUSTCASE AI</p>
          </SettingRow>
          <SettingRow label="Version">
            <p className="font-mono text-[#9299A8] sm:text-right">
              v{health?.version || "1.0.0"}
            </p>
          </SettingRow>
          <SettingRow label="Database">
            <p className="font-mono text-[#9299A8] sm:text-right">
              SQLite ({health?.database || "disconnected"})
            </p>
          </SettingRow>
        </div>
      </section>
    </div>
  );
}
