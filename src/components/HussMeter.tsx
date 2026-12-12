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
      ? "huss-aura-max border-yellow-300"
      : tier === "blazing"
        ? "huss-aura-blazing border-orange-400"
        : tier === "heating"
          ? "huss-aura-heating border-amber-500/70"
          : "border-zinc-700";

  const fillGradient =
    tier === "max-huss"
      ? "from-red-600 via-orange-500 to-yellow-300"
      : tier === "blazing"
        ? "from-red-600 via-orange-500 to-amber-400"
        : tier === "heating"
          ? "from-orange-600 to-amber-400"
          : "from-zinc-500 to-orange-500";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold tracking-wide text-zinc-100">{nickname}</span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2 py-0.5 text-xs font-bold text-orange-300 ring-1 ring-orange-400/50">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              {streak} STREAK
            </span>
          )}
        </div>
        <span className="font-mono text-sm font-semibold text-orange-300">
          {clamped}%
        </span>
      </div>

      <div
        className={`relative h-7 w-full overflow-hidden rounded-full border bg-zinc-900/90 transition-all duration-150 ${auraClass}`}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-100 ${fillGradient}`}
          style={{ width: `${clamped}%` }}
        />
        {tier === "max-huss" && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-black tracking-widest text-zinc-950">
            MAX HUSS
          </span>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span>Mic: {Math.round(audioIntensity * 100)}%</span>
        <span>Arms: {Math.round(motionIntensity * 100)}%</span>
      </div>
    </div>
  );
}
