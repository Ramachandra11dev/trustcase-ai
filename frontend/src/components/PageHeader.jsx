export function PageHeader({ title, subtitle, actions, showCursor = false }) {
  return (
    <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-start">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#F5F5F7]">
            {title}
          </h1>
          {showCursor && (
            <span
              className="inline-block h-7 w-[2px] bg-[#8875FF]"
              aria-hidden="true"
            />
          )}
        </div>
        {subtitle && (
          <p className="mt-1.5 text-[14px] text-[#9299A8]">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
