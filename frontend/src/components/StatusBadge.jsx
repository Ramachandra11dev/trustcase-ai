const STYLES = {
  passed: { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  verified: { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  "verified fixed": { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  completed: { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  approved: { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  fixed: { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  "true positive": { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },
  "true negative": { dot: "bg-[#16A36A]", badge: "bg-[#ECFDF5] text-[#128054] border-[#D1FAE5]" },

  failed: { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  reopened: { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  "still unresolved": { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  open: { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  critical: { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  "confirmed bug": { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  "false positive": { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },
  "false negative": { dot: "bg-[#DC4C5A]", badge: "bg-[#FEF2F2] text-[#C03645] border-[#FECACA]" },

  high: { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  medium: { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  "needs review": { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  "needs investigation": { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  paused: { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  "potential bug": { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },
  "environment or network error": { dot: "bg-[#D99024]", badge: "bg-[#FFFBEB] text-[#B46E10] border-[#FDE68A]" },

  exploring: { dot: "bg-[#4F8DF7]", badge: "bg-[#EFF6FF] text-[#2F6CE0] border-[#DBEAFE]" },
  explored: { dot: "bg-[#6855D9]", badge: "bg-[#F4F1FD] text-[#5B47CA] border-[#E4DDFB]" },
  generating_tests: { dot: "bg-[#6855D9]", badge: "bg-[#F4F1FD] text-[#5B47CA] border-[#E4DDFB]" },
  tests_ready: { dot: "bg-[#6855D9]", badge: "bg-[#F4F1FD] text-[#5B47CA] border-[#E4DDFB]" },
  executing: { dot: "bg-[#4F8DF7]", badge: "bg-[#EFF6FF] text-[#2F6CE0] border-[#DBEAFE]" },
  running: { dot: "bg-[#4F8DF7]", badge: "bg-[#EFF6FF] text-[#2F6CE0] border-[#DBEAFE]" },
  retesting: { dot: "bg-[#6855D9]", badge: "bg-[#F4F1FD] text-[#5B47CA] border-[#E4DDFB]" },

  cancelled: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  skipped: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  pending: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  created: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  blocked: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  low: { dot: "bg-[#98A2B3]", badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]" },
  "automation error": { dot: "bg-[#778196]", badge: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]" },
};

const DEFAULT_STYLE = {
  dot: "bg-[#98A2B3]",
  badge: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]",
};

export function StatusBadge({ value }) {
  if (!value) return null;
  const key = String(value).toLowerCase();
  const s = STYLES[key] || DEFAULT_STYLE;
  const label = String(value).replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap ${s.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${s.dot}`} />
      <span>{label}</span>
    </span>
  );
}
