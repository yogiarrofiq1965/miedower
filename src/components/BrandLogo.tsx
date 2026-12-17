import React from "react";
import { Flame } from "lucide-react";

export function BrandLogo({
  size = "md",
  subtitle,
}: {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}) {
  const iconBox =
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "sm"
      ? "h-8 w-8 rounded-xl"
      : "h-10 w-10 rounded-xl";

  const titleClass =
    size === "lg"
      ? "text-2xl font-extrabold tracking-tight"
      : size === "sm"
      ? "text-base font-extrabold tracking-tight"
      : "text-lg font-extrabold tracking-tight";

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`${iconBox} bg-gradient-to-br from-[#D92D20] to-[#EA580C] text-white flex items-center justify-center shadow-sm shrink-0`}
      >
        <Flame
          className={
            size === "lg" ? "w-6 h-6" : size === "sm" ? "w-4 h-4" : "w-5 h-5"
          }
          strokeWidth={2.5}
        />
      </div>
      <div className="leading-none">
        <div className={`${titleClass} text-zinc-900`}>
          Mie <span className="text-[#D92D20]">Dower</span>
        </div>
        {subtitle && (
          <p className="text-[11px] font-medium text-zinc-500 mt-0.5 truncate max-w-[180px]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
