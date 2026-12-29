import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp, Play, ShieldAlert, Sparkles } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { FormField, Input, Textarea } from "../components/FormField";
import { Notification } from "../components/Notification";

const FALLBACK_PROFILES = [
  { key: "quick", label: "Quick Scan", summary: "Basic website exploration and important functionality checks." },
  { key: "standard", label: "Standard Testing", summary: "Multiple pages, forms and common user journeys." },
  { key: "deep", label: "Deep Testing", summary: "Multi-step workflows, alternative paths, edge cases and failure investigation." },
  { key: "exhaustive", label: "Exhaustive Testing", summary: "Broader scenario combinations and deeper state exploration within limits." },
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
      .catch(() => {});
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
    <div className="mx-auto max-w-[700px]">
      <PageHeader
        title="New Test"
        subtitle="Configure your website URL, objective, and autonomous testing depth."
        actions={
          <Button variant="secondary" size="sm" onClick={applyDemoPreset}>
            <Sparkles className="h-3.5 w-3.5 text-[#6855D9]" />
            <span>Load Demo Store</span>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="tc-card p-6 space-y-5">
        {error && (
          <Notification type="error" message={error} onDismiss={() => setError("")} />
        )}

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

        <FormField
          label="3. Website Description (optional)"
          htmlFor="scan-desc"
          hint="Helps the AI planner understand key user journeys."
        >
          <Textarea
            id="scan-desc"
            rows={2}
            placeholder="Briefly describe what users can do on this website..."
            value={form.description}
            onChange={handleChange("description")}
          />
        </FormField>

        <FormField label="4. Testing Objective" htmlFor="scan-objective">
          <Input
            id="scan-objective"
            type="text"
            placeholder="Test login, search, cart workflows, form validation, and navigation"
            value={form.objective}
            onChange={handleChange("objective")}
          />
        </FormField>

        <div className="space-y-2">
          <p className="text-[12px] font-medium text-[#172033]">5. Testing Depth</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {profiles.map((p) => {
              const active = form.testing_depth === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, testing_depth: p.key }))}
                  className={`rounded-xl border p-3.5 text-left transition-all duration-150 ${
                    active
                      ? "border-[#6855D9] bg-[#F4F1FD]/70 shadow-[0_0_0_3px_rgba(104,85,217,0.08)]"
                      : "border-[#E8ECF2] bg-[#FFFFFF] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#172033]">
                      {p.label}
                    </span>
                    {p.key === "deep" && (
                      <span className="rounded-full bg-[#6855D9] px-2 py-0.5 text-[10px] font-medium text-white">
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#778196]">
                    {p.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Advanced Settings */}
        <div className="overflow-hidden rounded-xl border border-[#E8ECF2] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="flex w-full items-center justify-between px-4 py-3 text-[12px] font-medium text-[#172033] hover:bg-[#F1F5F9]"
          >
            <span>6. Advanced Settings</span>
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 text-[#778196]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#778196]" />
            )}
          </button>
          {showAdvanced && (
            <div className="space-y-4 border-t border-[#E8ECF2] bg-[#FFFFFF] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              <label className="flex cursor-pointer items-center gap-2.5 text-[12px] font-medium text-[#172033]">
                <input
                  type="checkbox"
                  checked={form.run_all}
                  onChange={handleChange("run_all")}
                  className="h-4 w-4 rounded accent-[#6855D9]"
                />
                <span>Run full autonomous pipeline (Explore → Plan → Execute automatically)</span>
              </label>
            </div>
          )}
        </div>

        {/* Safety & Authorization Notice */}
        <div className="rounded-xl border border-[#E8ECF2] bg-[#F8FAFC] p-4 space-y-2.5">
          <div className="flex items-start gap-2.5 text-[12px] text-[#778196]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D99024]" />
            <p className="leading-relaxed">
              Only test websites you own or are authorized to test. Same-origin limits,
              popup/download blocking, password redaction, and destructive action guards
              are enforced automatically.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 pt-0.5 text-[12px] font-medium text-[#172033]">
            <input
              type="checkbox"
              checked={form.authorization_confirmed}
              onChange={handleChange("authorization_confirmed")}
              className="h-4 w-4 rounded accent-[#6855D9]"
            />
            <span>I confirm I am authorized to test this website.</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8ECF2] pt-4">
          <span className="text-[12px] text-[#778196]">
            {form.run_all ? "Full autonomous run" : "Explore first, review before running"}
          </span>
          <Button type="submit" size="lg" loading={submitting}>
            <Play className="h-3.5 w-3.5" />
            <span>{submitting ? "Starting..." : "Start Testing"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
