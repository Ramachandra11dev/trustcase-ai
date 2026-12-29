import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ExternalLink, FolderKanban, Plus, Search } from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/Button";
import { FormField, Input, Textarea } from "../components/FormField";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { Modal } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { LoadingState } from "../components/LoadingState";
import { Notification } from "../components/Notification";

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function Projects({ onSelectRun }) {
  const [projects, setProjects] = useState([]);
  const [runs, setRuns] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    url: "",
    description: "",
    objective: "",
  });
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const [p, r] = await Promise.all([api.listProjects(), api.listRuns()]);
      setProjects(p);
      setRuns(r);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    const trimmedUrl = form.url.trim();
    if (!trimmedUrl.startsWith("http://") && !trimmedUrl.startsWith("https://")) {
      setError("Please enter a valid URL starting with http:// or https://");
      return;
    }
    if (form.name.trim().length < 2) {
      setError("Project name must be at least 2 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createProject({
        name: form.name.trim(),
        url: trimmedUrl,
        description: form.description.trim() || "Website testing project.",
        objective: form.objective.trim(),
      });
      setCreateOpen(false);
      setForm({ name: "", url: "", description: "", objective: "" });
      setNotice(`Project "${created.name}" created.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openLatestRun = (project) => {
    const projectRun = runs.find((r) => r.project_id === project.id);
    if (projectRun) {
      onSelectRun?.(projectRun.id);
      navigate(projectRun.status === "completed" ? "/reports" : "/execution");
    } else {
      navigate("/new-test");
    }
  };

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.url.toLowerCase().includes(q) ||
      (p.description || "").toLowerCase().includes(q)
    );
  });

  if (loading) return <LoadingState label="Loading projects..." />;

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Manage websites configured for autonomous testing."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Create Project</span>
          </Button>
        }
      />

      {error && (
        <Notification
          type="error"
          message={error}
          onDismiss={() => setError("")}
          className="mb-5"
        />
      )}
      {notice && (
        <Notification
          type="success"
          message={notice}
          onDismiss={() => setNotice("")}
          className="mb-5"
        />
      )}

      {projects.length === 0 ? (
        <div className="tc-card">
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create a project or run a new website test to track all discovered pages and test history."
            actionLabel="Create Project"
            onAction={() => setCreateOpen(true)}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects or URLs..."
              className="rounded-full pl-10"
            />
          </div>

          <DataTable
            columns={[
              {
                key: "name",
                label: "Project",
                render: (p) => (
                  <div className="min-w-0">
                    <p className="font-semibold text-[#172033]">{p.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#778196] line-clamp-1 max-w-[280px]">
                      {p.description}
                    </p>
                  </div>
                ),
              },
              {
                key: "url",
                label: "Website URL",
                render: (p) => (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[12px] text-[#4F8DF7] hover:underline truncate max-w-[220px]"
                  >
                    <span className="truncate">{p.url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ),
              },
              {
                key: "created_at",
                label: "Created",
                render: (p) => (
                  <span className="text-[12px] text-[#778196] whitespace-nowrap">
                    {formatDate(p.created_at)}
                  </span>
                ),
              },
              {
                key: "run_count",
                label: "Total Runs",
                render: (p) => (
                  <span className="rounded-full border border-[#E8ECF2] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] text-[#172033]">
                    {p.run_count}
                  </span>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (p) => {
                  const latest = runs.find((r) => r.project_id === p.id);
                  return <StatusBadge value={latest ? latest.status : "created"} />;
                },
              },
              {
                key: "action",
                label: "Action",
                align: "right",
                render: (p) => (
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      openLatestRun(p);
                    }}
                  >
                    <span>Open</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                ),
              },
            ]}
            rows={filtered}
            onRowClick={openLatestRun}
            emptyRow="No projects match your search."
          />
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => !submitting && setCreateOpen(false)}
        title="Create Project"
        subtitle="Save a website target for future autonomous test runs."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Project Name" htmlFor="proj-name" required>
            <Input
              id="proj-name"
              placeholder="ShopNova Store"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Website URL" htmlFor="proj-url" required>
            <Input
              id="proj-url"
              type="url"
              placeholder="https://example.com"
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Description" htmlFor="proj-desc">
            <Textarea
              id="proj-desc"
              rows={2}
              placeholder="What can users do on this website?"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </FormField>
          <FormField label="Default Testing Objective" htmlFor="proj-obj">
            <Input
              id="proj-obj"
              placeholder="Login, navigation, search, cart & form validation"
              value={form.objective}
              onChange={(e) => setForm((f) => ({ ...f, objective: e.target.value }))}
            />
          </FormField>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
