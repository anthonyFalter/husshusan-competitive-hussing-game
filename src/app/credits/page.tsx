import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export default function CreditsPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="p5-menu-item-enter inline-flex -skew-x-12 items-center gap-2 border-2 border-[#f8f8fc] bg-[#090910] px-5 py-2.5 text-sm font-black uppercase tracking-wider text-[#f8f8fc] shadow-[5px_5px_0px_#1f2363] transition hover:bg-[#880015]"
        >
          <ArrowLeft className="h-4 w-4 skew-x-12" />
          <span className="skew-x-12">Main Menu</span>
        </Link>
        <div
          className="p5-wedge-enter bg-[#f8f8fc] px-7 py-2.5 text-[#090910] shadow-[6px_6px_0px_#880015]"
          style={{ clipPath: "polygon(6% 0, 100% 0, 94% 100%, 0 100%)" }}
        >
          <h1 className="text-2xl font-black italic uppercase tracking-tight sm:text-3xl">
            Cre<span className="text-[#880015]">dits</span>
          </h1>
        </div>
      </header>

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
