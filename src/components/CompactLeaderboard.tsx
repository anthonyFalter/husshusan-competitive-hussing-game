"use client";

import { Flame, Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/types/game";

interface CompactLeaderboardProps {
  entries: LeaderboardEntry[];
}

export function CompactLeaderboard({ entries }: CompactLeaderboardProps) {
  return (
    <section className="p5-card w-full overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-white/80 bg-[#1F2363] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-300" />
          <h2 className="text-sm font-black uppercase tracking-widest text-white">
            Top Hussers
          </h2>
        </div>
        <span className=" -skew-x-12 bg-[#880015] px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-white ring-1 ring-white/80">
          <span className="inline-block skew-x-12">Live Rank</span>
        </span>
      </div>

      <div className="p-4">
        {entries.length === 0 ? (
          <p className="text-xs font-medium text-zinc-400">
            No matches finished yet. Start a 1v1 to claim #1.
          </p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {entries.map((entry, index) => (
              <li
                key={`${entry.nickname}-${index}`}
                className="flex items-center justify-between border border-white/15 bg-[#0d0e1a] px-3 py-2 transition hover:border-white/50"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex h-6 w-7 items-center justify-center font-mono text-xs font-black ${
                      index === 0
                        ? "bg-[#880015] text-white ring-1 ring-white"
                        : "bg-[#1F2363] text-zinc-100"
                    }`}
                  >
                    #{index + 1}
                  </span>
                  <span className="font-bold tracking-wide text-white">
                    {entry.nickname}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-mono font-bold text-amber-300">
                    {entry.peakHuss} peak
                  </span>
                  {entry.bestStreak >= 2 && (
                    <span className="inline-flex items-center gap-1 bg-[#880015]/80 px-2 py-0.5 font-bold text-white ring-1 ring-white/50">
                      <Flame className="h-3 w-3 text-amber-300" />
                      {entry.bestStreak}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
