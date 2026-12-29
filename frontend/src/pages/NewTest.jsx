import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Play, ShieldAlert } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { FormField, Input, Textarea } from "../components/FormField";
import { Notification } from "../components/Notification";

const DEMO_PRESET = {
  url: "http://127.0.0.1:3000",
  name: "ShopNova Demo Store",
  description:
    "An online demo shopping application where users can register, log in, browse products, search the catalog, add items to cart, and complete a synthetic checkout.",
  objective:
    "Test login form validation, registration validation, product search accuracy, cart total calculation, and navigation links.",
  instructions:
    "Use synthetic demo credentials (demo@shopnova.test / DemoPass123!) and do not submit real payments.",
};

export function NewTest({ onRunCreated }) {
  const [form, setForm] = useState({
    url: "",
    name: "",
    description: "",
    objective: "",
    instructions: "",
    authorization_confirmed: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleChange = (field) => (e) => {
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const applyDemoPreset = () => {
    setForm({ ...DEMO_PRESET, authorization_confirmed: true });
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
    if (form.description.trim().length < 10) {
      setError("Please provide a short description of the website (at least 10 characters).");
      return;
    }
    if (!form.authorization_confirmed) {
      setError("Confirm that you own or have permission to test this website.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createRun({
        name: form.name.trim(),
        url: trimmedUrl,
        description: form.description.trim(),
        objective: form.objective.trim(),
        instructions: form.instructions.trim(),
        authorization_confirmed: true,
        auto_start: true,
      });
      await onRunCreated(res.id);
      navigate("/exploration");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[600px]">
      <PageHeader
        title="New Test"
        subtitle="Provide a website URL and description to launch autonomous exploration."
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Website URL" htmlFor="scan-url" required>
            <Input
              id="scan-url"
              type="url"
              placeholder="http://127.0.0.1:3000"
              value={form.url}
              onChange={handleChange("url")}
              required
            />
          </FormField>

          <FormField label="Website Name" htmlFor="scan-name" required>
            <Input
              id="scan-name"
              type="text"
              placeholder="Demo Shopping Website"
              value={form.name}
              onChange={handleChange("name")}
              required
            />
          </FormField>
        </div>

        <FormField
          label="Website Description"
          htmlFor="scan-desc"
          required
          hint="Briefly explain the pages and core user flows."
        >
          <Textarea
            id="scan-desc"
            rows={3}
            placeholder="Describe what users can do on this website..."
            value={form.description}
            onChange={handleChange("description")}
            required
          />
        </FormField>

        <FormField label="Testing Objective" htmlFor="scan-objective">
          <Input
            id="scan-objective"
            type="text"
            placeholder="Test login, search, cart calculation, and navigation links"
            value={form.objective}
            onChange={handleChange("objective")}
          />
        </FormField>

        <FormField
          label="Optional Instructions"
          htmlFor="scan-instructions"
          hint="Synthetic demo accounts only — never enter real passwords or API keys."
        >
          <Textarea
            id="scan-instructions"
            rows={2}
            placeholder="Optional synthetic credentials or constraints..."
            value={form.instructions}
            onChange={handleChange("instructions")}
          />
        </FormField>

        {/* Subtle Authorization Notice */}
        <div className="rounded-lg border border-[#222633] bg-[#0D1018] p-3.5 space-y-2.5">
          <div className="flex items-start gap-2.5 text-[12px] text-[#9299A8]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9299A8]" />
            <p className="leading-relaxed">
              Only test websites you own or have explicit permission to test. TRUSTCASE AI enforces
              same-origin crawling, blocks destructive or payment actions, and redacts sensitive fields.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[12px] text-[#F5F5F7]">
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
            Max 12 pages · 90s explore limit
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
