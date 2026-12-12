import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CreditsPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Main Menu
        </Link>
        <h1 className="text-sm font-bold uppercase tracking-widest text-zinc-300">
          Credits
        </h1>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-sm text-zinc-300">
        <h2 className="text-lg font-bold text-zinc-100">HussHussan</h2>
        <p className="text-zinc-400">
          Built with Next.js, TypeScript, Tailwind CSS, Socket.IO, Web Audio API,
          and MediaPipe Pose Landmarker.
        </p>
      </section>
    </main>
  );
}
