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
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Main Menu
        </Link>
        <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
          Select Mode
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Display Name (No signup needed)
        </label>
        <input
          type="text"
          maxLength={20}
          placeholder="e.g. TurboHusser"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none focus:border-orange-500"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-orange-500/50 bg-zinc-900/80 p-5">
          <div>
            <div className="mb-3 inline-flex rounded-lg bg-orange-500/15 p-2 text-orange-400">
              <Swords className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-zinc-100">1v1 (Duos)</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Head-to-head hussing duel. Create a Kahoot-style room code and
              challenge a friend.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleCreate1v1}
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Creating..." : "Create 1v1 Room"}
          </button>
        </div>

        <div className="relative flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 opacity-60">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="inline-flex rounded-lg bg-zinc-800 p-2 text-zinc-400">
                <Users className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-300">
                <Lock className="h-3 w-3" />
                Coming Soon
              </span>
            </div>
            <h2 className="text-lg font-bold text-zinc-300">2v2 (Groupies)</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Team-based hussing battles. Reserved for a future release.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="mt-5 w-full cursor-not-allowed rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-zinc-500"
          >
            Future Release
          </button>
        </div>
      </div>

      <form
        onSubmit={handleJoinRoom}
        className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
      >
        <h3 className="text-sm font-bold text-zinc-200">
          Have a Room Code? Join a Match
        </h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            maxLength={6}
            placeholder="ENTER CODE (e.g. HUSS42)"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 font-mono text-sm uppercase tracking-widest text-zinc-100 outline-none focus:border-orange-500"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-zinc-100 px-6 py-3 text-sm font-bold text-zinc-950 transition hover:bg-white disabled:opacity-50"
          >
            {busy ? "Joining..." : "Join Room"}
          </button>
        </div>
        {error && <p className="text-xs font-medium text-red-400">{error}</p>}
      </form>
    </main>
  );
}
