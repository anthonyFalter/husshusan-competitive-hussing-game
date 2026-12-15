"use client";

import { Flame } from "lucide-react";
import { getHussAuraTier } from "@/lib/game/hussScoring";

interface HussMeterProps {
  nickname: string;
  value: number; // 0 - 100
  streak?: number;
  audioIntensity?: number;
  motionIntensity?: number;
}

export function HussMeter({
  nickname,
  value,
  streak = 0,
  audioIntensity = 0,
  motionIntensity = 0,
}: HussMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const tier = getHussAuraTier(clamped);

  const auraClass =
    tier === "max-huss"
      ? "huss-sway-max border-amber-300 ring-2 ring-orange-500/80"
      : tier === "blazing"
        ? "huss-sway-blazing border-orange-400 ring-1 ring-[#c40020]"
        : tier === "heating"
          ? "huss-sway-heating huss-aura-heating border-[#c40020]"
          : "border-[#3c44a8]";

  const fillGradient =
    tier === "max-huss"
      ? "from-[#c40020] via-orange-500 to-amber-300"
      : tier === "blazing"
        ? "from-[#1F2363] via-[#c40020] to-orange-400"
        : tier === "heating"
          ? "from-[#1F2363] to-[#c40020]"
          : "from-[#1F2363] to-[#3c44a8]";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-black uppercase tracking-wide text-white">
            {nickname}
          </span>
          {streak >= 2 && (
            <span className="inline-flex -skew-x-6 items-center gap-1 bg-[#880015] px-2 py-0.5 text-[11px] font-black uppercase text-white ring-1 ring-white">
              <Flame className="h-3 w-3 skew-x-6 text-amber-300" />
              <span className="skew-x-6">{streak} STREAK</span>
            </span>
          )}
        </div>

        {/* Sakuga-style percentage callout badge */}
        <span className="rounded-full border-2 border-white bg-[#090910] px-2.5 py-0.5 font-mono text-xs font-black text-white shadow-[2px_2px_0px_#1F2363]">
          {clamped}%
        </span>
      </div>

      <div
        className={`relative h-7 w-full overflow-hidden rounded-full border-2 bg-[#090910] transition-all duration-150 ${auraClass}`}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-100 ${fillGradient}`}
          style={{ width: `${clamped}%` }}
        />
        {tier === "max-huss" && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-black uppercase tracking-widest text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            MAX HUSS!
          </span>
        )}
      </div>

      <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
        <span className="border border-white/20 bg-[#121324] px-2 py-0.5 font-mono">
          MIC {Math.round(audioIntensity * 100)}%
        </span>
        <span className="border border-white/20 bg-[#121324] px-2 py-0.5 font-mono">
          HANDS {Math.round(motionIntensity * 100)}%
        </span>
      </div>
    </div>
  );
}
