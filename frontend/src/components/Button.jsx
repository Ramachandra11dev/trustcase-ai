import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-[#8875FF] text-white border border-transparent hover:bg-[#7A66F5]",
  secondary:
    "bg-[#10141D] text-[#F5F5F7] border border-[#222633] hover:bg-[#171C28] hover:border-[#32384A]",
  ghost:
    "bg-transparent text-[#9299A8] border border-transparent hover:bg-[#141824] hover:text-[#F5F5F7]",
  danger:
    "bg-transparent text-[#E45B65] border border-[#E45B65]/30 hover:bg-[#E45B65]/10",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs gap-1.5 rounded-md",
  md: "px-4 py-2 text-[13px] gap-2 rounded-lg",
  lg: "px-5 py-2.5 text-sm gap-2 rounded-lg",
};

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
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#8875FF]/40 disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
});
