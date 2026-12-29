export function Logo() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M12 2.5L4.5 5.6V11.3C4.5 16.05 7.7 20.43 12 21.75C16.3 20.43 19.5 16.05 19.5 11.3V5.6L12 2.5Z"
          stroke="#8875FF"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M8.8 12.1L11 14.3L15.4 9.7"
          stroke="#F5F5F7"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[14px] font-semibold tracking-[0.04em] text-[#F5F5F7]">
        TRUSTCASE AI
      </span>
    </div>
  );
}
