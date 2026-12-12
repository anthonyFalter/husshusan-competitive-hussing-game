import Link from "next/link";
import { Flame, Play, Settings, Users } from "lucide-react";
import { LiveLeaderboard } from "@/components/LiveLeaderboard";

export default function HomePage() {
  return (
    <main className="relative mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-10 overflow-hidden px-6 py-12">
      {/* Decorative P5 geometric diagonal accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-[140%] -translate-x-1/2 -rotate-3 border-y-2 border-white/15 bg-gradient-to-r from-[#880015]/30 via-[#1F2363]/35 to-[#880015]/25"
      />

      <div className="flex flex-col items-center text-center">
        <div className="mb-4 inline-flex -skew-x-12 items-center gap-2 border-2 border-white bg-[#1F2363] px-4 py-1 text-xs font-black uppercase tracking-widest text-white shadow-[3px_3px_0px_#880015]">
          <Flame className="h-3.5 w-3.5 skew-x-12 text-amber-300" />
          <span className="skew-x-12">No Login • Instant Browser Multiplayer</span>
        </div>

        <h1 className="flex flex-wrap items-center justify-center gap-1.5 text-5xl font-black italic uppercase tracking-tight sm:text-6xl">
          <span className="text-white drop-shadow-[4px_4px_0px_#1F2363]">
            HUSS
          </span>
          <span className="-skew-x-6 border-2 border-white bg-[#880015] px-3 py-0.5 text-white shadow-[4px_4px_0px_#1F2363]">
            <span className="inline-block skew-x-6">HUSSAN</span>
          </span>
        </h1>

        <p className="mt-4 max-w-md text-sm font-medium leading-relaxed text-zinc-300">
          Who husses the fastest, hardest, and loudest? Powered by your
          microphone and webcam arm-movement tracking.
        </p>
      </div>

      <nav className="flex w-full max-w-sm flex-col gap-3.5">
        <Link
          href="/play"
          className="p5-btn-primary flex items-center justify-center gap-2.5 px-6 py-3.5 text-base font-black uppercase tracking-wider"
        >
          <Play className="h-5 w-5 fill-current" />
          Play
        </Link>
        <Link
          href="/settings"
          className="p5-btn-secondary flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold uppercase tracking-wider"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <Link
          href="/credits"
          className="p5-btn-dark flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold uppercase tracking-wider"
        >
          <Users className="h-4 w-4" />
          Credits
        </Link>
      </nav>

      <div className="w-full max-w-md">
        <LiveLeaderboard />
      </div>
    </main>
  );
}
