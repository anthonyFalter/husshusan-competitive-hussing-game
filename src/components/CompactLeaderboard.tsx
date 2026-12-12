"use client";

import { Flame, Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/types/game";

interface CompactLeaderboardProps {
  entries: LeaderboardEntry[];
}

export function CompactLeaderboard({ entries }: CompactLeaderboardProps) {
  return (
    <section className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 backdrop-blur">
      <div className="mb-3 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-amber-400" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
          Top Hussers
        </h2>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-zinc-500">
          No matches finished yet. Start a 1v1 to claim #1.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-800/80 text-sm">
          {entries.map((entry, index) => (
            <li
              key={`${entry.nickname}-${index}`}
              className="flex items-center justify-between py-1.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-5 font-mono text-xs text-zinc-500">
                  #{index + 1}
                </span>
                <span className="font-medium text-zinc-100">{entry.nickname}</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono text-orange-300">
                  {entry.peakHuss} peak
                </span>
                {entry.bestStreak >= 2 && (
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    <Flame className="h-3.5 w-3.5" />
                    {entry.bestStreak}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
