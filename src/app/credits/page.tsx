import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export default function CreditsPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between border-b-2 border-white/20 pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-zinc-300 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Main Menu
        </Link>
        <h1 className="-skew-x-12 border-2 border-white bg-[#1F2363] px-3 py-1 text-xs font-black uppercase tracking-widest text-white shadow-[3px_3px_0px_#880015]">
          <span className="inline-block skew-x-12">Credits</span>
        </h1>
      </div>

      <section className="p5-card flex flex-col gap-4 p-6 text-sm text-zinc-200">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-300" />
          <h2 className="text-xl font-black uppercase tracking-wide text-white">
            HussHussan
          </h2>
        </div>
        <p className="leading-relaxed text-zinc-300">
          Built with Next.js, TypeScript, Tailwind CSS, Socket.IO, Web Audio API,
          and MediaPipe Pose Landmarker.
        </p>
      </section>
    </main>
  );
}
