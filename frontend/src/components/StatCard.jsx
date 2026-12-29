export function StatCard({ label, value, dotColor, sublabel, delta, deltaPositive = true }) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E8ECF2] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(23,32,51,0.025)] transition-shadow duration-150 hover:shadow-[0_4px_12px_-4px_rgba(23,32,51,0.07)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-[#778196] truncate">{label}</p>
        {dotColor && <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />}
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-[#172033] tabular-nums">
          {value}
        </p>
        {delta && (
          <span
            className={`text-[11px] font-medium ${
              deltaPositive ? "text-[#16A36A]" : "text-[#DC4C5A]"
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      {sublabel && <p className="mt-2 text-[11px] text-[#98A2B3] truncate">{sublabel}</p>}
    </div>
  );
}
