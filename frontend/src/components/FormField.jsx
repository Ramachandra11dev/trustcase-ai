const baseControl =
  "w-full rounded-lg border border-[#222633] bg-[#0D1018] px-3.5 py-2 text-[13px] text-[#F5F5F7] placeholder-[#636A79] transition-colors duration-150 focus:border-[#8875FF] focus:outline-none disabled:opacity-50";

export function FormField({ label, htmlFor, hint, required = false, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-[12px] font-medium text-[#F5F5F7]"
        >
          {label}
          {required && <span className="ml-1 text-[#8875FF]">*</span>}
        </label>
      )}
      {children}
      {hint && <p className="text-[11px] text-[#9299A8]">{hint}</p>}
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
    <select className={`${baseControl} cursor-pointer ${className}`} {...props}>
      {children}
    </select>
  );
}
