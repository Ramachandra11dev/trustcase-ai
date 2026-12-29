export function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-[0_2px_8px_rgba(104,85,217,0.28)]"
        style={{
          background:
            "radial-gradient(circle at 30% 25%, #8EA8FF 0%, #6855D9 52%, #4F8DF7 100%)",
        }}
        aria-hidden="true"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3.2L5.5 6.1V11.3C5.5 15.6 8.3 19.4 12 20.6C15.7 19.4 18.5 15.6 18.5 11.3V6.1L12 3.2Z"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M9.1 12L11.1 14L15 10"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="text-[14px] font-semibold tracking-[-0.01em] text-[#172033]">
          TRUSTCASE <span className="text-[#6855D9]">AI</span>
        </span>
      )}
    </div>
  );
}
