export function StatCard({ label, value, subtext, icon: Icon, accent = "cyan" }) {
  const accentMap = {
    cyan: "bg-cyan-500/15 text-cyan-300 ring-cyan-500/30",
    blue: "bg-blue-500/15 text-blue-300 ring-blue-500/30",
    violet: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
    emerald: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
    rose: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
    amber: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  };
  return (
    <div className="glass-card p-5 transition hover:border-slate-600/60">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white">{value}</p>
          {subtext && <p className="mt-1.5 text-xs text-slate-400">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${accentMap[accent] || accentMap.cyan}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
