const DOT_COLORS = {
  passed: "bg-[#35B879]",
  verified: "bg-[#35B879]",
  "verified fixed": "bg-[#35B879]",
  completed: "bg-[#35B879]",
  approved: "bg-[#35B879]",

  failed: "bg-[#E45B65]",
  reopened: "bg-[#E45B65]",
  "still unresolved": "bg-[#E45B65]",
  open: "bg-[#E45B65]",
  critical: "bg-[#E45B65]",

  high: "bg-[#D99B43]",
  medium: "bg-[#D99B43]",
  "needs review": "bg-[#D99B43]",
  "needs investigation": "bg-[#D99B43]",
  paused: "bg-[#D99B43]",
  cancelled: "bg-[#636A79]",
  retesting: "bg-[#8875FF]",
  fixed: "bg-[#35B879]",

  exploring: "bg-[#8875FF]",
  explored: "bg-[#8875FF]",
  generating_tests: "bg-[#8875FF]",
  tests_ready: "bg-[#8875FF]",
  executing: "bg-[#8875FF]",
  running: "bg-[#8875FF]",

  "automation error": "bg-[#9299A8]",
  "environment or network error": "bg-[#D99B43]",
  "confirmed bug": "bg-[#E45B65]",
  "potential bug": "bg-[#D99B43]",
  "true positive": "bg-[#35B879]",
  "true negative": "bg-[#35B879]",
  "false positive": "bg-[#E45B65]",
  "false negative": "bg-[#E45B65]",
  blocked: "bg-[#9299A8]",
  skipped: "bg-[#636A79]",
  pending: "bg-[#636A79]",
  created: "bg-[#636A79]",
  low: "bg-[#636A79]",
};

const TEXT_COLORS = {
  passed: "text-[#35B879]",
  verified: "text-[#35B879]",
  completed: "text-[#35B879]",
  failed: "text-[#E45B65]",
  reopened: "text-[#E45B65]",
  open: "text-[#E45B65]",
  critical: "text-[#E45B65]",
  exploring: "text-[#8875FF]",
  executing: "text-[#8875FF]",
  generating_tests: "text-[#8875FF]",
  retesting: "text-[#8875FF]",
  running: "text-[#8875FF]",
};

export function StatusBadge({ value }) {
  if (!value) return null;
  const key = String(value).toLowerCase();
  const dot = DOT_COLORS[key] || "bg-[#636A79]";
  const text = TEXT_COLORS[key] || "text-[#9299A8]";
  const label = String(value).replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium capitalize whitespace-nowrap ${text}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dot}`} />
      <span>{label}</span>
    </span>
  );
}
