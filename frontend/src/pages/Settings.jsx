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
        <p className="text-[13px] font-medium text-[#172033]">{label}</p>
        {description && (
          <p className="mt-0.5 text-[12px] text-[#778196]">{description}</p>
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
    <div className="max-w-[780px] space-y-6">
      <PageHeader
        title="Settings"
        subtitle="General info, testing preferences, browser safety, and AI provider status."
      />

      {savedMsg && (
        <Notification type="success" message={savedMsg} onDismiss={() => setSavedMsg("")} />
      )}

      {/* AI Configuration */}
      <section className="tc-card overflow-hidden">
        <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#172033]">AI Configuration</h2>
          <p className="mt-0.5 text-[12px] text-[#778196]">
            Managed via <code className="font-mono text-[#172033]">backend/.env</code> (API keys are never exposed to the browser).
          </p>
        </div>
        <div className="divide-y divide-[#EEF2F7] px-5">
          <SettingRow
            label="Active Provider"
            description="Falls back to the local deterministic planner when no API key is configured."
          >
            <div className="sm:text-right">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  health?.status === "ok"
                    ? "border-[#D1FAE5] bg-[#ECFDF5] text-[#128054]"
                    : "border-[#FECACA] bg-[#FEF2F2] text-[#C03645]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health?.status === "ok" ? "bg-[#16A36A]" : "bg-[#DC4C5A]"
                  }`}
                />
                {health?.status === "ok" ? "Online" : "Offline"}
              </span>
              <p className="mt-1 font-mono text-[12px] text-[#172033]">
                {health?.ai_provider || "unknown"}
              </p>
            </div>
          </SettingRow>
          <SettingRow
            label="Reasoning Model"
            description="Complex test planning & bug analysis (AI_REASONING_MODEL)."
          >
            <p className="font-mono text-[12px] text-[#778196] sm:text-right">
              {health?.reasoning_model || health?.ai_model || "—"}
            </p>
          </SettingRow>
          <SettingRow label="Fast Model" description="Simpler structured tasks (AI_FAST_MODEL).">
            <p className="font-mono text-[12px] text-[#778196] sm:text-right">
              {health?.fast_model || "—"}
            </p>
          </SettingRow>
          <SettingRow
            label="Bug Verification"
            description="Re-runs failed tests in a fresh Chromium context before confirming."
          >
            <p className="text-[12px] font-medium text-[#16A36A] sm:text-right">
              {health?.verify_bug_on_failure === false ? "Disabled" : "Enabled (2-run confirm)"}
            </p>
          </SettingRow>
          <SettingRow
            label="Mode"
            description="Set AI_PROVIDER=gemini or openai and AI_API_KEY in backend/.env for a live LLM."
          >
            <p className="text-[12px] font-medium text-[#172033] sm:text-right">
              {health?.is_mock_ai ? "Local Deterministic Planner" : "Live LLM API"}
            </p>
          </SettingRow>
        </div>
      </section>

      {/* Testing Preferences */}
      <section className="tc-card overflow-hidden">
        <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#172033]">Testing Preferences</h2>
          <p className="mt-0.5 text-[12px] text-[#778196]">
            Local UI preferences stored in your browser.
          </p>
        </div>
        <div className="divide-y divide-[#EEF2F7] px-5">
          <SettingRow
            label="Default Demo URL"
            description="Pre-filled when clicking Load Demo Store on New Test."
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
              className="rounded-full"
              aria-label="Live polling interval"
            >
              <option value="1000">1.0 second</option>
              <option value="1500">1.5 seconds</option>
              <option value="3000">3.0 seconds</option>
            </Select>
          </SettingRow>
        </div>
        <div className="flex justify-end border-t border-[#E8ECF2] bg-[#F8FAFC] px-5 py-3">
          <Button size="sm" onClick={savePrefs}>
            Save Changes
          </Button>
        </div>
      </section>

      {/* Browser & Security */}
      <section className="tc-card overflow-hidden">
        <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#172033]">
            Browser &amp; Security Settings
          </h2>
          <p className="mt-0.5 text-[12px] text-[#778196]">
            Enforced by <code className="font-mono text-[#172033]">backend/app/browser/safety.py</code>.
          </p>
        </div>
        <div className="divide-y divide-[#EEF2F7] px-5 text-[12px]">
          <SettingRow
            label="Browser Engine"
            description="Playwright tries bundled Chromium first, then Google Chrome / Edge."
          >
            <p className="font-medium text-[#172033] sm:text-right">Chromium (headless)</p>
          </SettingRow>
          <SettingRow
            label="Popup & Download Blocking"
            description="Prevents untrusted sites from triggering downloads or extra tabs."
          >
            <p className="font-medium text-[#16A36A] sm:text-right">Enforced</p>
          </SettingRow>
          <SettingRow
            label="Safety Policy"
            description="Same-origin limits, password redaction, SSRF & destructive action guards."
          >
            <p className="font-medium text-[#16A36A] sm:text-right">Enforced</p>
          </SettingRow>
        </div>
      </section>

      {/* General / App Info */}
      <section className="tc-card overflow-hidden">
        <div className="border-b border-[#E8ECF2] bg-[#F8FAFC] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-[#172033]">General</h2>
        </div>
        <div className="divide-y divide-[#EEF2F7] px-5 text-[12px]">
          <SettingRow label="Product" description="Explore. Test. Prove. Retest.">
            <p className="font-semibold text-[#172033] sm:text-right">TRUSTCASE AI</p>
          </SettingRow>
          <SettingRow label="Version">
            <p className="font-mono text-[#778196] sm:text-right">
              v{health?.version || "1.1.0"}
            </p>
          </SettingRow>
          <SettingRow label="Database">
            <p className="font-mono text-[#778196] sm:text-right">
              SQLite ({health?.database || "disconnected"})
            </p>
          </SettingRow>
        </div>
      </section>
    </div>
  );
}
