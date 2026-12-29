export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#172033]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-[13px] text-[#778196]">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
