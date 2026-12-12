"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Flame, Play, RotateCcw, Trophy } from "lucide-react";
import { HussMeter } from "@/components/HussMeter";
import { CompactLeaderboard } from "@/components/CompactLeaderboard";
import type { LeaderboardEntry } from "@/types/game";

type RoomView = "lobby" | "match" | "results";

const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { nickname: "TurboHusser", peakHuss: 98, bestStreak: 5, wins: 7 },
  { nickname: "LoudArm99", peakHuss: 91, bestStreak: 3, wins: 4 },
  { nickname: "HussMaster", peakHuss: 84, bestStreak: 2, wins: 3 },
];

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = (params.code ?? "HUSS42").toUpperCase();
  const playerName = searchParams.get("name") || "Husser 1";

  const [view, setView] = useState<RoomView>("lobby");
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <Link
          href="/play"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Modes
        </Link>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5">
          <span className="text-xs text-zinc-400">ROOM CODE</span>
          <span className="font-mono text-base font-black tracking-widest text-orange-400">
            {code}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Copy room code"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* UI-only view switcher so collaborators can preview every room stage */}
        <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs">
          {(["lobby", "match", "results"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              className={`rounded-lg px-3 py-1.5 font-semibold capitalize transition ${
                view === tab
                  ? "bg-orange-500 text-white"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      {view === "lobby" && (
        <section className="flex flex-col gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-100">{playerName} (You)</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-0.5 text-xs font-bold text-orange-300">
                  <Flame className="h-3.5 w-3.5" />3 STREAK
                </span>
              </div>
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                Camera + Mic Preview Placeholder
              </div>
              <span className="text-xs text-emerald-400">Ready</span>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-100">Opponent (Placeholder)</span>
                <span className="text-xs text-zinc-500">1v1 Duos</span>
              </div>
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                Opponent Camera Placeholder
              </div>
              <span className="text-xs text-zinc-400">Waiting / Ready</span>
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setView("match")}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-8 py-3 text-sm font-bold text-white transition hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Match (Preview)
            </button>
          </div>
        </section>
      )}

      {view === "match" && (
        <section className="flex flex-col gap-6">
          <div className="flex items-center justify-center">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-2 font-mono text-xl font-black text-zinc-100">
              00:20
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                Player 1 Webcam + Arm Tracking Placeholder
              </div>
              <HussMeter
                nickname={playerName}
                value={72}
                streak={3}
                audioIntensity={0.75}
                motionIntensity={0.68}
              />
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                Player 2 Webcam + Arm Tracking Placeholder
              </div>
              <HussMeter
                nickname="Opponent"
                value={88}
                streak={2}
                audioIntensity={0.85}
                motionIntensity={0.9}
              />
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setView("results")}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-6 py-2.5 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              End Match (Preview Results)
            </button>
          </div>
        </section>
      )}

      {view === "results" && (
        <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-6">
          <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-orange-500/40 bg-zinc-900/70 p-6 text-center">
            <Trophy className="h-8 w-8 text-amber-400" />
            <h2 className="text-2xl font-black text-zinc-100">
              {playerName} Wins!
            </h2>
            <p className="text-xs text-zinc-400">
              Streak: 4 Wins • Peak Huss: 94%
            </p>
          </div>

          <CompactLeaderboard entries={MOCK_LEADERBOARD} />

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setView("lobby")}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Rematch
            </button>
            <Link
              href="/play"
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              Mode Select
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              Main Menu
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
