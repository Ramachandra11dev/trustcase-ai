const baseControl =
  "w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-[13px] text-[#172033] placeholder-[#98A2B3] transition-all duration-150 focus:border-[#6855D9] focus:outline-none focus:ring-2 focus:ring-[#6855D9]/15 disabled:opacity-50 disabled:bg-[#F8FAFC]";

export function FormField({ label, htmlFor, hint, required = false, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-[12px] font-medium text-[#172033]"
        >
          {label}
          {required && <span className="ml-1 text-[#6855D9]">*</span>}
        </label>
      )}
      {children}
      {hint && <p className="text-[11px] text-[#778196]">{hint}</p>}
    </div>
  );
}

export function Input({ className = "", ...props }) {
  return <input className={`${baseControl} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${baseControl} resize-y ${className}`} {...props} />;
}

export function Select({ className = "", children, ...props }) {
  return (
    <select
      className={`${baseControl} cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
