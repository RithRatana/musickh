import React from "react";

/**
 * Minimal Midnight Purple route transition screen (no heavy skeleton shadow boxes).
 */
export default function PublicLoading() {
  return (
    <div className="min-h-screen bg-[#070A18] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="flex items-end gap-1.5 h-8" aria-label="Loading">
          <span className="w-1.5 h-4 rounded-full bg-gradient-to-t from-[#9333EA] to-[#EC4899] eq-bar" style={{ animationDelay: "0ms" }} />
          <span className="w-1.5 h-7 rounded-full bg-gradient-to-t from-[#9333EA] to-[#EC4899] eq-bar" style={{ animationDelay: "140ms" }} />
          <span className="w-1.5 h-5 rounded-full bg-gradient-to-t from-[#9333EA] to-[#EC4899] eq-bar" style={{ animationDelay: "280ms" }} />
          <span className="w-1.5 h-8 rounded-full bg-gradient-to-t from-[#9333EA] to-[#EC4899] eq-bar" style={{ animationDelay: "420ms" }} />
          <span className="w-1.5 h-4 rounded-full bg-gradient-to-t from-[#9333EA] to-[#EC4899] eq-bar" style={{ animationDelay: "560ms" }} />
        </div>
        <span className="text-xs font-medium text-[#9D97BC] tracking-wide">MusicKH AI</span>
      </div>
    </div>
  );
}
