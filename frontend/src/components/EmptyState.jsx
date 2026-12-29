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
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="mb-4 text-[#636A79]">
        <Icon className="h-9 w-9 stroke-[1.5]" />
      </div>
      <h3 className="text-[15px] font-semibold text-[#F5F5F7]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-[13px] text-[#9299A8] leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#8875FF] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#7A66F5]"
        >
          <Plus className="h-4 w-4" />
          <span>{actionLabel}</span>
        </Link>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#8875FF] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#7A66F5]"
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
