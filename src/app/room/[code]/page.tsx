"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Flame,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { HussMeter } from "@/components/HussMeter";
import { LiveLeaderboard } from "@/components/LiveLeaderboard";
import { HussAudioAnalyzer } from "@/lib/audio/hussAudioAnalyzer";
import { HussLocalRecognizer } from "@/lib/audio/hussLocalRecognizer";
import { HussSpeechRecognizer } from "@/lib/audio/hussSpeechRecognizer";
import { computeCombinedHussRate, nextHussMeterValue } from "@/lib/game/hussScoring";
import { loadSettings, saveLocalStreak } from "@/lib/settings";
import { getSocket } from "@/lib/socket/client";
import { HussPoseTracker } from "@/lib/vision/poseTracker";
import type { RoomState } from "@/types/game";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [cvReady, setCvReady] = useState(false);
  const [voiceDetected, setVoiceDetected] = useState(false);
  const [recognizedPhrase, setRecognizedPhrase] = useState("");
  const [micLevel, setMicLevel] = useState(0);
  const [localVoiceStatus, setLocalVoiceStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [copied, setCopied] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HussAudioAnalyzer | null>(null);
  const speechRecognizerRef = useRef<HussSpeechRecognizer | null>(null);
  const localRecognizerRef = useRef<HussLocalRecognizer | null>(null);
  const poseRef = useRef<HussPoseTracker | null>(null);
  const meterRef = useRef(0);
  const scoreRef = useRef(0);

  // Connect to room via Socket.IO
  useEffect(() => {
    const socket = getSocket();
    setSocketId(socket.id ?? null);

    const onConnect = () => {
      setSocketId(socket.id ?? null);
      socket.emit("room:get", code);
    };

    const onRoomState = (nextState: RoomState) => {
      setRoomError(null);
      setRoom(nextState);
    };

    const onRoomError = (payload: { message: string }) => {
      setRoomError(payload.message);
    };

    socket.on("connect", onConnect);
    socket.on("room:state", onRoomState);
    socket.on("room:error", onRoomError);
    socket.emit("room:get", code);

    return () => {
      socket.off("connect", onConnect);
      socket.off("room:state", onRoomState);
      socket.off("room:error", onRoomError);
    };
  }, [code]);

  // Initialize local camera + microphone + MediaPipe Pose
  useEffect(() => {
    let cancelled = false;

    async function setupMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const settings = loadSettings();
        const gain = 1 + (settings.micSensitivity / 100) * 2.5;
        const audioAnalyzer = new HussAudioAnalyzer({
          noiseFloor: settings.noiseFloor,
          gain,
        });
        await audioAnalyzer.attachStream(stream);
        audioRef.current = audioAnalyzer;

        if (!HussSpeechRecognizer.isSupported()) {
          throw new Error(
            "Speech recognition is unavailable in this browser. Use a browser that supports the Web Speech API."
          );
        }
        const localRecognizer = new HussLocalRecognizer(stream, {
          onPhraseDetected: () => {
            if (!cancelled) {
              speechRecognizerRef.current?.markHussDetected();
            }
          },
          onTranscript: (text) => {
            if (!cancelled) setRecognizedPhrase(text.trim());
          },
          onStatusChange: (status) => {
            if (!cancelled) setLocalVoiceStatus(status);
          },
          onError: (message) => {
            if (!cancelled) setMediaError(message);
          },
        });
        localRecognizerRef.current = localRecognizer;
        void localRecognizer.start();

        const speechRecognizer = new HussSpeechRecognizer(
          (message) => {
            if (!cancelled) setMediaError(message);
          },
          () => {
            if (!cancelled) void localRecognizer.start();
          }
        );
        speechRecognizer.start();
        speechRecognizerRef.current = speechRecognizer;

        const poseTracker = new HussPoseTracker();
        await poseTracker.init();
        if (!cancelled) {
          poseRef.current = poseTracker;
          setCvReady(true);
        } else {
          poseTracker.dispose();
        }
      } catch (error) {
        if (!cancelled) {
          setMediaError(
            error instanceof Error
              ? error.message
              : "Camera or microphone permission denied. Enable both in browser settings to huss."
          );
        }
      }
    }

    setupMedia();

    return () => {
      cancelled = true;
      audioRef.current?.stop();
      audioRef.current = null;
      speechRecognizerRef.current?.stop();
      speechRecognizerRef.current = null;
      localRecognizerRef.current?.stop();
      localRecognizerRef.current = null;
      poseRef.current?.dispose();
      poseRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  // Re-attach stream when video element mounts/updates
  useEffect(() => {
    if (videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [room?.status]);

  // Keep voice recognition active in the lobby so players can verify the cue
  // before the match starts.
  useEffect(() => {
    if (!room || room.status === "finished") {
      setVoiceDetected(false);
      return;
    }

    let rafId = 0;
    let lastCheckMs = 0;
    const tick = (nowMs: number) => {
      if (nowMs - lastCheckMs >= 100) {
        lastCheckMs = nowMs;
        setMicLevel(audioRef.current?.sampleIntensity() ?? 0);
        const detected =
          (speechRecognizerRef.current?.consumeHussSignal(nowMs) ?? 0) > 0;
        setVoiceDetected((current) => (current === detected ? current : detected));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [room?.status]);

  // Persist local win streak when match finishes
  useEffect(() => {
    if (room?.status !== "finished" || !socketId) return;
    const me = room.players.find((p) => p.id === socketId);
    if (me) {
      saveLocalStreak(me.streak);
    }
  }, [room?.status, room?.players, socketId]);

  // Real-time scoring & telemetry loop during "playing"
  useEffect(() => {
    if (room?.status !== "playing") return;

    meterRef.current = 0;
    scoreRef.current = 0;

    const socket = getSocket();
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastEmitMs = 0;

    const tick = (nowMs: number) => {
      const dt = Math.min(0.1, Math.max(0.008, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const audioIntensity =
        speechRecognizerRef.current?.consumeHussSignal(nowMs) ?? 0;
      const motionIntensity =
        videoRef.current && poseRef.current
          ? poseRef.current.detectPoseIntensity(videoRef.current, nowMs)
          : 0;

      const combinedRate = computeCombinedHussRate({
        audioIntensity,
        motionIntensity,
      });

      meterRef.current = nextHussMeterValue(meterRef.current, combinedRate, dt);
      scoreRef.current += combinedRate * 100 * dt;

      if (nowMs - lastEmitMs >= 65) {
        lastEmitMs = nowMs;
        socket.emit("huss:telemetry", {
          code,
          hussMeter: meterRef.current,
          totalScore: scoreRef.current,
          audioIntensity,
          motionIntensity,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [room?.status, code]);

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const me = room?.players.find((p) => p.id === socketId);
  const winner = room?.players.find((p) => p.id === room.winnerId);

  const toggleReady = () => {
    if (!me) return;
    getSocket().emit("player:ready", { code, ready: !me.ready });
  };

  const startMatch = () => {
    getSocket().emit(
      "match:start",
      { code },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok && res.error) {
          setRoomError(res.error);
        }
      }
    );
  };

  const requestRematch = () => {
    getSocket().emit("match:rematch", { code });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-6 py-8">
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
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="text-xs text-zinc-400">
          CV: {cvReady ? <span className="text-emerald-400">Ready</span> : "Loading..."}
        </div>
        <div className="text-xs text-zinc-400">
          Mic:{" "}
          <span className="inline-flex h-2 w-16 overflow-hidden rounded-full bg-zinc-800 align-middle">
            <span
              className="block h-full bg-emerald-400 transition-[width]"
              style={{ width: `${Math.round(micLevel * 100)}%` }}
            />
          </span>
        </div>
        <div className="text-xs text-zinc-400">
          Voice:{" "}
          {voiceDetected ? (
            <span className="text-emerald-400">Huss detected</span>
          ) : localVoiceStatus === "loading" ? (
            <span className="text-amber-300">Loading local voice model...</span>
          ) : localVoiceStatus === "ready" ? (
            <span className="text-emerald-400">Local voice ready</span>
          ) : (
            <span>Waiting for “huss”</span>
          )}
          {recognizedPhrase && (
            <span className="ml-2 text-zinc-500">Heard: {recognizedPhrase}</span>
          )}
        </div>
      </header>

      {roomError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-center text-sm text-red-300">
          {roomError}{" "}
          <Link href="/play" className="underline">
            Return to Mode Select
          </Link>
        </div>
      )}

      {mediaError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          {mediaError}
        </div>
      )}

      {!room ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
          Connecting to room <span className="font-mono text-zinc-200">{code}</span>...
        </div>
      ) : room.status === "finished" ? (
        <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-6">
          <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-orange-500/40 bg-zinc-900/70 p-6 text-center">
            <Trophy className="h-8 w-8 text-amber-400" />
            <h2 className="text-2xl font-black text-zinc-100">
              {winner ? `${winner.nickname} Wins!` : "Match Finished"}
            </h2>
            {winner && (
              <p className="text-xs text-zinc-400">
                Score: {winner.totalScore} • Peak Huss: {winner.peakHuss}% • Streak:{" "}
                {winner.streak}
              </p>
            )}
          </div>

          <LiveLeaderboard />

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={requestRematch}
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
      ) : (
        <section className="flex flex-col gap-6">
          {(room.status === "countdown" || room.status === "playing") && (
            <div className="flex items-center justify-center">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-2 font-mono text-2xl font-black text-orange-400">
                {room.status === "countdown"
                  ? room.countdownRemaining > 0
                    ? `GET READY: ${room.countdownRemaining}`
                    : "HUSS!"
                  : `00:${String(room.timeRemaining).padStart(2, "0")}`}
              </div>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {room.players.map((player) => {
              const isMe = player.id === socketId;
              return (
                <div
                  key={player.id}
                  className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-200">
                      {player.nickname} {isMe ? "(You)" : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      {player.streak >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2 py-0.5 font-bold text-orange-300">
                          <Flame className="h-3 w-3" />
                          {player.streak}
                        </span>
                      )}
                      {room.status === "lobby" && (
                        <span
                          className={
                            player.ready ? "text-emerald-400" : "text-zinc-500"
                          }
                        >
                          {player.ready ? "Ready" : "Not Ready"}
                        </span>
                      )}
                    </div>
                  </div>

                  {isMe ? (
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="aspect-video w-full -scale-x-100 rounded-xl border border-zinc-800 bg-zinc-950 object-cover"
                    />
                  ) : (
                    <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-xs text-zinc-500">
                      <Camera className="h-5 w-5" />
                      <span>Opponent Live Telemetry</span>
                    </div>
                  )}

                  <HussMeter
                    nickname={player.nickname}
                    value={player.hussMeter}
                    streak={player.streak}
                    audioIntensity={player.audioIntensity}
                    motionIntensity={player.motionIntensity}
                  />
                </div>
              );
            })}

            {room.players.length < 2 && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/20 p-8 text-center">
                <p className="text-sm font-semibold text-zinc-300">
                  Waiting for Opponent...
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Share room code{" "}
                  <span className="font-mono text-orange-400">{code}</span> to
                  start the 1v1 duel.
                </p>
              </div>
            )}
          </div>

          {room.status === "lobby" && me && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={toggleReady}
                className={`rounded-xl px-6 py-2.5 text-sm font-bold transition ${
                  me.ready
                    ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                }`}
              >
                {me.ready ? "Ready!" : "Mark Ready"}
              </button>

              {me.isHost && (
                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={startMatch}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-8 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Match
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
