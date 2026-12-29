import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const STYLES = {
  error: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]",
  info: "border-[#E8ECF2] bg-[#FFFFFF] text-[#475569]",
  warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
};

const ICONS = {
  error: { Icon: AlertCircle, color: "text-[#DC4C5A]" },
  success: { Icon: CheckCircle2, color: "text-[#16A36A]" },
  info: { Icon: Info, color: "text-[#6855D9]" },
  warning: { Icon: AlertCircle, color: "text-[#D99024]" },
};

export function Notification({ type = "info", message, onDismiss, className = "" }) {
  if (!message) return null;
  const { Icon, color } = ICONS[type] || ICONS.info;
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] shadow-[0_1px_2px_rgba(23,32,51,0.03)] ${
        STYLES[type] || STYLES.info
      } ${className}`}
      role={type === "error" ? "alert" : "status"}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
      <div className="flex-1 leading-relaxed">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full p-0.5 text-[#778196] transition-colors hover:bg-black/5 hover:text-[#172033]"
          aria-label="Dismiss message"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
