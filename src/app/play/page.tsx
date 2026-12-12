"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Swords, Users } from "lucide-react";
import { getSocket } from "@/lib/socket/client";
import { loadLocalStreak, loadNickname, saveNickname } from "@/lib/settings";

export default function PlayPage() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = loadNickname();
    if (saved) setNickname(saved);
    getSocket();
  }, []);

  const handleCreate1v1 = () => {
    const resolvedName = nickname.trim() || "Husser 1";
    saveNickname(resolvedName);
    setError(null);
    setBusy(true);
    const socket = getSocket();
    socket.emit(
      "room:create",
      {
        nickname: resolvedName,
        mode: "1v1",
        streak: loadLocalStreak(),
      },
      (res: { ok: boolean; code?: string; error?: string }) => {
        setBusy(false);
        if (!res.ok || !res.code) {
          setError(res.error ?? "Failed to create room.");
          return;
        }
        router.push(`/room/${res.code}`);
      }
    );
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) {
      setError("Enter a room code to join.");
      return;
    }

    const resolvedName = nickname.trim() || "Challenger";
    saveNickname(resolvedName);
    setError(null);
    setBusy(true);
    const socket = getSocket();
    socket.emit(
      "room:join",
      {
        code: cleaned,
        nickname: resolvedName,
        streak: loadLocalStreak(),
      },
      (res: { ok: boolean; error?: string }) => {
        setBusy(false);
        if (!res.ok) {
          setError(res.error ?? "Could not join room.");
          return;
        }
        router.push(`/room/${cleaned}`);
      }
    );
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between border-b-2 border-white/20 pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-zinc-300 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Main Menu
        </Link>
        <span className="-skew-x-12 border-2 border-white bg-[#880015] px-3 py-1 text-xs font-black uppercase tracking-widest text-white shadow-[3px_3px_0px_#1F2363]">
          <span className="inline-block skew-x-12">Select Mode</span>
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-black uppercase tracking-widest text-zinc-300">
          Display Name (No signup needed)
        </label>
        <input
          type="text"
          maxLength={20}
          placeholder="e.g. TurboHusser"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="w-full border-2 border-white/80 bg-[#0d0e1a] px-4 py-3 text-sm font-semibold text-white shadow-[4px_4px_0px_#1F2363] outline-none transition focus:border-white focus:shadow-[4px_4px_0px_#880015]"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="p5-card-crimson flex flex-col justify-between p-5">
          <div>
            <div className="mb-3 inline-flex border-2 border-white bg-[#880015] p-2 text-white shadow-[2px_2px_0px_#1F2363]">
              <Swords className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-black uppercase tracking-wide text-white">
              1v1 (Solo)
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              Head-to-head hussing duel. Create a Kahoot-style room code and
              challenge a friend.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleCreate1v1}
            className="p5-btn-primary mt-5 w-full px-4 py-2.5 text-sm font-black uppercase tracking-wider disabled:opacity-50"
          >
            {busy ? "Creating..." : "Create 1v1 Room"}
          </button>
        </div>

        <div className="p5-card-indigo relative flex flex-col justify-between p-5 opacity-70">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="inline-flex border-2 border-white/50 bg-[#1F2363] p-2 text-zinc-200">
                <Users className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 border border-white/50 bg-[#090910] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                <Lock className="h-3 w-3" />
                Coming Soon
              </span>
            </div>
            <h2 className="text-lg font-black uppercase tracking-wide text-zinc-200">
              2v2 (Duos)
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Team-based hussing battles. Reserved for a future release.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="mt-5 w-full cursor-not-allowed border-2 border-white/25 bg-[#090910] px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-zinc-500"
          >
            Future Release
          </button>
        </div>
      </div>

      <form
        onSubmit={handleJoinRoom}
        className="p5-card flex flex-col gap-3.5 p-5"
      >
        <h3 className="text-sm font-black uppercase tracking-wider text-white">
          Have a Room Code? Join a Match
        </h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            maxLength={6}
            placeholder="ENTER CODE (e.g. HUSS42)"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            className="flex-1 border-2 border-white/80 bg-[#090910] px-4 py-3 font-mono text-sm font-bold uppercase tracking-widest text-white outline-none focus:border-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="p5-btn-secondary px-6 py-3 text-sm font-black uppercase tracking-wider disabled:opacity-50"
          >
            {busy ? "Joining..." : "Join Room"}
          </button>
        </div>
        {error && (
          <p className="border-l-4 border-[#880015] bg-[#880015]/20 px-3 py-1.5 text-xs font-bold text-rose-200">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
