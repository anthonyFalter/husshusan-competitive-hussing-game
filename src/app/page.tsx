import Link from "next/link";
import { Flame, Play, Settings, Users } from "lucide-react";
import { CompactLeaderboard } from "@/components/CompactLeaderboard";
import type { LeaderboardEntry } from "@/types/game";

const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { nickname: "TurboHusser", peakHuss: 98, bestStreak: 5, wins: 7 },
  { nickname: "LoudArm99", peakHuss: 91, bestStreak: 3, wins: 4 },
  { nickname: "HussMaster", peakHuss: 84, bestStreak: 2, wins: 3 },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-10 px-6 py-12">
      <div className="text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-orange-300">
          <Flame className="h-3.5 w-3.5" />
          No Login • Instant Browser Multiplayer
        </div>
        <h1 className="bg-gradient-to-r from-amber-300 via-orange-500 to-red-500 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-6xl">
          HUSSHUSSAN
        </h1>
        <p className="mt-3 max-w-md text-sm text-zinc-400">
          Who husses the fastest, hardest, and loudest? Powered by your microphone
          and webcam arm-movement tracking.
        </p>
      </div>

      <nav className="flex w-full max-w-sm flex-col gap-3">
        <Link
          href="/play"
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-orange-600/25 transition hover:brightness-110"
        >
          <Play className="h-5 w-5 fill-current" />
          Play
        </Link>
        <Link
          href="/settings"
          className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <Link
          href="/credits"
          className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
        >
          <Users className="h-4 w-4" />
          Credits
        </Link>
      </nav>

      <div className="w-full max-w-md">
        <CompactLeaderboard entries={MOCK_LEADERBOARD} />
      </div>
    </main>
  );
}
