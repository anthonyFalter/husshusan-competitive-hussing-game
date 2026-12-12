"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Copy, Check } from "lucide-react";
import { HussMeter } from "@/components/HussMeter";
import { getSocket } from "@/lib/socket/client";
import type { RoomState } from "@/types/game";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const socket = getSocket();

    const handleRoomState = (nextState: RoomState) => {
      setRoom(nextState);
    };

    socket.on("room:state", handleRoomState);
    socket.emit("room:get", code);

    return () => {
      socket.off("room:state", handleRoomState);
    };
  }, [code]);

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <Link
          href="/play"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Leave Room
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
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {!room ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
          Connecting to room <span className="font-mono text-zinc-200">{code}</span>...
        </div>
      ) : (
        <section className="grid gap-6 md:grid-cols-2">
          {room.players.map((player) => (
            <div
              key={player.id}
              className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
            >
              <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                Webcam + Pose Tracking Feed (Boilerplate)
              </div>
              <HussMeter
                nickname={player.nickname}
                value={player.hussMeter}
                streak={player.streak}
                audioIntensity={player.audioIntensity}
                motionIntensity={player.motionIntensity}
              />
            </div>
          ))}

          {room.players.length < 2 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/20 p-8 text-center">
              <p className="text-sm font-semibold text-zinc-300">
                Waiting for Opponent...
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Share room code <span className="font-mono text-orange-400">{code}</span> to
                start the 1v1 duel.
              </p>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
