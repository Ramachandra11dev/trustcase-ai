import { Loader2 } from "lucide-react";

export function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-20 text-[13px] text-[#9299A8]">
      <Loader2 className="h-4 w-4 animate-spin text-[#8875FF]" />
      <span>{label}</span>
    </div>
  );
}
