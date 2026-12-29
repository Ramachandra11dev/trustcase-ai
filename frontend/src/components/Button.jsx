import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "tc-pill-primary text-white border border-transparent",
  secondary: "tc-pill-secondary text-[#172033]",
  dark: "bg-[#1E2430] text-white border border-transparent shadow-[0_2px_8px_rgba(23,32,51,0.18)] hover:bg-[#131823]",
  ghost: "bg-transparent text-[#778196] border border-transparent hover:bg-[#F1F5F9] hover:text-[#172033]",
  danger:
    "bg-[#FEF2F2] text-[#DC4C5A] border border-[#FECACA] shadow-[0_1px_2px_rgba(220,76,90,0.08)] hover:bg-[#FEE2E2] hover:border-[#FCA5A5]",
  subtle:
    "bg-[#F1F5F9] text-[#98A2B3] border border-[#E8ECF2] hover:text-[#172033] hover:bg-[#E8EDF4]",
};

const SIZES = {
  xs: "px-3 py-1 text-[11px] gap-1.5",
  sm: "px-3.5 py-1.5 text-[12px] gap-1.5",
  md: "px-4 py-2 text-[13px] gap-2",
  lg: "px-5 py-2.5 text-[14px] gap-2",
};

/** Apple-inspired pill/bubble button system (999px capsule radius). */
export const Button = forwardRef(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    disabled = false,
    className = "",
    type = "button",
    children,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap transition-all duration-[180ms] ease-out active:scale-[0.97] focus:outline-none focus:ring-2 focus:ring-[#6855D9]/25 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
});

/** Perfectly circular Apple-inspired icon control. */
export const IconButton = forwardRef(function IconButton(
  {
    variant = "secondary",
    size = "md",
    active = false,
    className = "",
    type = "button",
    children,
    ...props
  },
  ref
) {
  const sizes = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-10 w-10",
  };
  const styles =
    variant === "ghost"
      ? active
        ? "bg-[#F1EEFC] text-[#6855D9]"
        : "bg-transparent text-[#778196] hover:bg-[#F1F5F9] hover:text-[#172033]"
      : variant === "danger"
        ? "bg-[#FEF2F2] border border-[#FECACA] text-[#DC4C5A] hover:bg-[#FEE2E2]"
        : active
          ? "bg-[#F1EEFC] border border-[#DDD6FE] text-[#6855D9] shadow-sm"
          : "bg-white border border-[#E8ECF2] text-[#778196] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:bg-[#F3F6FA] hover:text-[#172033] hover:border-[#D4DCE7]";

  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-all duration-[180ms] ease-out active:scale-[0.95] focus:outline-none focus:ring-2 focus:ring-[#6855D9]/25 disabled:cursor-not-allowed disabled:opacity-45 ${sizes[size] || sizes.md} ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});
