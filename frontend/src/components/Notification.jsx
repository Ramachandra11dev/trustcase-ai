import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const STYLES = {
  error: "border-[#E45B65]/35 bg-[#E45B65]/10 text-[#F5F5F7]",
  success: "border-[#35B879]/35 bg-[#35B879]/10 text-[#F5F5F7]",
  info: "border-[#222633] bg-[#10141D] text-[#9299A8]",
  warning: "border-[#D99B43]/35 bg-[#D99B43]/10 text-[#F5F5F7]",
};

const ICONS = {
  error: { Icon: AlertCircle, color: "text-[#E45B65]" },
  success: { Icon: CheckCircle2, color: "text-[#35B879]" },
  info: { Icon: Info, color: "text-[#8875FF]" },
  warning: { Icon: AlertCircle, color: "text-[#D99B43]" },
};

export function Notification({ type = "info", message, onDismiss, className = "" }) {
  if (!message) return null;
  const { Icon, color } = ICONS[type] || ICONS.info;
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] ${STYLES[type] || STYLES.info} ${className}`}
      role={type === "error" ? "alert" : "status"}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
      <div className="flex-1 leading-relaxed">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-[#9299A8] hover:text-[#F5F5F7]"
          aria-label="Dismiss message"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
