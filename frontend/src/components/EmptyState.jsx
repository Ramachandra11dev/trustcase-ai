import { FileText, Plus } from "lucide-react";
import { Link } from "react-router-dom";

export function EmptyState({
  icon: Icon = FileText,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E8ECF2] bg-[#FFFFFF] text-[#778196] shadow-[0_1px_2px_rgba(23,32,51,0.04)]">
        <Icon className="h-5 w-5 stroke-[1.75]" />
      </div>
      <h3 className="text-[15px] font-semibold text-[#172033]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-[13px] text-[#778196] leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="tc-pill-primary mt-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white transition-all duration-[180ms] active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" />
          <span>{actionLabel}</span>
        </Link>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="tc-pill-primary mt-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white transition-all duration-[180ms] active:scale-[0.97]"
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
