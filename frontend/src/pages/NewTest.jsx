import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp, Play, ShieldAlert } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { FormField, Input, Textarea } from "../components/FormField";
import { Notification } from "../components/Notification";

const FALLBACK_PROFILES = [
  { key: "quick", label: "Quick Scan", summary: "Basic exploration, key links, and smoke checks." },
  { key: "standard", label: "Standard Testing", summary: "Multiple pages, positive/negative tests, and form validation." },
  { key: "deep", label: "Deep Testing", summary: "Recommended: Multi-step workflows, boundary cases, state checks, and bug verification." },
  { key: "exhaustive", label: "Exhaustive Testing", summary: "Expanded exploration, deeper journeys, edge combinations, and regressions." },
];

function getDefaultDemoUrl() {
  try {
    const prefs = JSON.parse(localStorage.getItem("trustcase_ui_prefs") || "{}");
    return prefs.defaultTarget || "http://127.0.0.1:3000";
  } catch {
    return "http://127.0.0.1:3000";
  }
}

export function NewTest({ onRunCreated }) {
  const [profiles, setProfiles] = useState(FALLBACK_PROFILES);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [form, setForm] = useState({
    url: "",
    name: "",
    description: "",
    objective: "",
    instructions: "",
    testing_depth: "deep",
    max_pages: "",
    max_depth: "",
    max_tests: "",
    run_all: true,
    authorization_confirmed: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api
      .depthProfiles()
      .then((res) => {
        if (res?.profiles?.length) setProfiles(res.profiles);
      })
      .catch(() => {
        // fallback profiles already loaded
      });
  }, []);

  const handleChange = (field) => (e) => {
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const applyDemoPreset = () => {
    setForm((prev) => ({
      ...prev,
      url: getDefaultDemoUrl(),
      name: "ShopNova Demo Store",
      description:
        "An online demo shopping application where users can register, log in, browse products, search the catalog, add items to cart, and complete a synthetic checkout.",
      objective:
        "Explore pages, execute multi-step shopping workflows, validate forms, search accuracy, cart math, and navigation links.",
      instructions:
        "Use synthetic demo credentials (demo@shopnova.test / DemoPass123!) and do not submit real payments.",
      testing_depth: "deep",
      authorization_confirmed: true,
    }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedUrl = form.url.trim();
    if (!trimmedUrl.startsWith("http://") && !trimmedUrl.startsWith("https://")) {
      setError("Please enter a valid URL starting with http:// or https://");
      return;
    }
    if (form.name.trim().length < 2) {
      setError("Please enter a website name (at least 2 characters).");
      return;
    }
    if (!form.authorization_confirmed) {
      setError("Confirm that you own or have permission to test this website.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      url: trimmedUrl,
      description: form.description.trim(),
      objective: form.objective.trim(),
      instructions: form.instructions.trim(),
      testing_depth: form.testing_depth,
      authorization_confirmed: true,
      auto_start: !form.run_all,
      run_all: form.run_all,
    };
    if (form.max_pages) payload.max_pages = Number(form.max_pages);
    if (form.max_depth !== "") payload.max_depth = Number(form.max_depth);
    if (form.max_tests) payload.max_tests = Number(form.max_tests);

    setSubmitting(true);
    try {
      const res = await api.createRun(payload);
      await onRunCreated(res.id);
      navigate(form.run_all ? "/execution" : "/exploration");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[660px]">
      <PageHeader
        title="New Test"
        subtitle="Configure your website URL, objective, and testing depth."
        actions={
          <Button variant="secondary" size="sm" onClick={applyDemoPreset}>
            Load Demo Store
          </Button>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-[#222633] bg-[#10141D] p-5"
      >
        {error && <Notification type="error" message={error} onDismiss={() => setError("")} />}

        {/* Step 1 & 2 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="1. Website URL" htmlFor="scan-url" required>
            <Input
              id="scan-url"
              type="url"
              placeholder="https://example.com"
              value={form.url}
              onChange={handleChange("url")}
              required
            />
          </FormField>
          <FormField label="2. Website Name" htmlFor="scan-name" required>
            <Input
              id="scan-name"
              type="text"
              placeholder="Demo Store"
              value={form.name}
              onChange={handleChange("name")}
              required
            />
          </FormField>
        </div>

        {/* Step 3 */}
        <FormField
          label="3. Website Description (optional)"
          htmlFor="scan-desc"
          hint="Helps the planner understand key user journeys."
        >
          <Textarea
            id="scan-desc"
            rows={2}
            placeholder="Briefly describe what users can do on this website..."
            value={form.description}
            onChange={handleChange("description")}
          />
        </FormField>

        {/* Step 4 */}
        <FormField label="4. Testing Objective" htmlFor="scan-objective">
          <Input
            id="scan-objective"
            type="text"
            placeholder="Test login, search, cart workflows, form validation, and navigation"
            value={form.objective}
            onChange={handleChange("objective")}
          />
        </FormField>

        {/* Step 5: Testing Depth Selector */}
        <div className="space-y-2">
          <p className="text-[12px] font-medium text-[#F5F5F7]">
            5. Testing Depth
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {profiles.map((p) => {
              const active = form.testing_depth === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, testing_depth: p.key }))}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-[#8875FF] bg-[#19162D]"
                      : "border-[#222633] bg-[#0D1018] hover:border-[#32384A]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#F5F5F7]">{p.label}</span>
                    {p.key === "deep" && (
                      <span className="text-[10px] font-medium text-[#8875FF]">Recommended</span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#9299A8]">{p.summary}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 6: Expandable Advanced Options */}
        <div className="rounded-lg border border-[#222633] bg-[#0D1018]">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-[12px] font-medium text-[#9299A8] hover:text-[#F5F5F7]"
          >
            <span>6. Advanced Options</span>
            {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showAdvanced && (
            <div className="space-y-4 border-t border-[#222633] p-3.5">
              <div className="grid grid-cols-3 gap-3">
                <FormField label="Max Pages" htmlFor="adv-pages">
                  <Input
                    id="adv-pages"
                    type="number"
                    min="1"
                    max="25"
                    placeholder="Auto"
                    value={form.max_pages}
                    onChange={handleChange("max_pages")}
                  />
                </FormField>
                <FormField label="Max Depth" htmlFor="adv-depth">
                  <Input
                    id="adv-depth"
                    type="number"
                    min="0"
                    max="5"
                    placeholder="Auto"
                    value={form.max_depth}
                    onChange={handleChange("max_depth")}
                  />
                </FormField>
                <FormField label="Max Tests" htmlFor="adv-tests">
                  <Input
                    id="adv-tests"
                    type="number"
                    min="1"
                    max="30"
                    placeholder="Auto"
                    value={form.max_tests}
                    onChange={handleChange("max_tests")}
                  />
                </FormField>
              </div>
              <FormField
                label="Optional Instructions"
                htmlFor="scan-instructions"
                hint="Synthetic demo accounts only — never enter real passwords."
              >
                <Textarea
                  id="scan-instructions"
                  rows={2}
                  placeholder="Optional constraints or synthetic credentials..."
                  value={form.instructions}
                  onChange={handleChange("instructions")}
                />
              </FormField>
              <label className="flex cursor-pointer items-center gap-2.5 text-[12px] text-[#F5F5F7]">
                <input
                  type="checkbox"
                  checked={form.run_all}
                  onChange={handleChange("run_all")}
                  className="h-3.5 w-3.5 rounded border-[#222633] bg-[#080A10] accent-[#8875FF]"
                />
                <span>Run full autonomous pipeline (Explore → Plan → Execute automatically)</span>
              </label>
            </div>
          )}
        </div>

        {/* Step 7: Safety & Authorization */}
        <div className="rounded-lg border border-[#222633] bg-[#0D1018] p-3.5 space-y-2.5">
          <div className="flex items-start gap-2.5 text-[12px] text-[#9299A8]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9299A8]" />
            <p className="leading-relaxed">
              Only test websites you own or are authorized to test. Same-origin limits, popup/download blocking, password redaction, and destructive action guards are enforced.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 pt-0.5 text-[12px] text-[#F5F5F7]">
            <input
              type="checkbox"
              checked={form.authorization_confirmed}
              onChange={handleChange("authorization_confirmed")}
              className="h-3.5 w-3.5 rounded border-[#222633] bg-[#080A10] accent-[#8875FF]"
            />
            <span>I confirm I am authorized to test this website.</span>
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[#222633] pt-4">
          <span className="text-[11px] text-[#636A79]">
            {form.run_all ? "Full autonomous run" : "Explore first, review before running"}
          </span>
          <Button type="submit" loading={submitting}>
            <Play className="h-3.5 w-3.5" />
            <span>{submitting ? "Starting..." : "Start Testing"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
