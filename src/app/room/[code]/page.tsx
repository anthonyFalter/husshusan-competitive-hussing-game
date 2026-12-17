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
import { computeCombinedHussRate, nextHussMeterValue } from "@/lib/game/hussScoring";
import {
  loadLocalStreak,
  loadNickname,
  loadSettings,
  saveLocalStreak,
} from "@/lib/settings";
import { getSocket } from "@/lib/socket/client";
import { HussHandTracker } from "@/lib/vision/handTracker";
import type { RoomState } from "@/types/game";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaReady, setMediaReady] = useState(false);
  const [micSuspended, setMicSuspended] = useState(false);
  const [handsReady, setHandsReady] = useState(false);
  const [voiceDetected, setVoiceDetected] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [localVoiceStatus, setLocalVoiceStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [copied, setCopied] = useState(false);
  const [remoteFrames, setRemoteFrames] = useState<Record<string, string>>({});
  const [localTelemetry, setLocalTelemetry] = useState<{
    hussMeter: number;
    audioIntensity: number;
    motionIntensity: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HussAudioAnalyzer | null>(null);
  const localRecognizerRef = useRef<HussLocalRecognizer | null>(null);
  const handTrackerRef = useRef<HussHandTracker | null>(null);
  const meterRef = useRef(0);
  const scoreRef = useRef(0);

  // Connect to room via Socket.IO or PeerJS fallback
  useEffect(() => {
    const socket = getSocket();
    setSocketId(socket.id ?? null);
    let autoJoinAttempted = false;

    const onConnect = () => {
      setSocketId(socket.id ?? null);
      socket.emit("room:get", code);
    };

    const onRoomState = (nextState: RoomState) => {
      const currentId = socket.id ?? null;
      setSocketId(currentId);
      setRoomError(null);
      setRoom(nextState);

      if (
        !autoJoinAttempted &&
        currentId &&
        nextState.status === "lobby" &&
        nextState.players.length < 2 &&
        !nextState.players.some((p) => p.id === currentId)
      ) {
        autoJoinAttempted = true;
        socket.emit(
          "room:join",
          {
            code,
            nickname: loadNickname() || "Challenger",
            streak: loadLocalStreak(),
          },
          (res: { ok: boolean; error?: string }) => {
            if (!res.ok && res.error) {
              setRoomError(res.error);
            }
          }
        );
      }
    };

    const onRoomError = (payload: { message: string }) => {
      setRoomError(payload.message);
    };

    const onVideoFrame = (payload: { playerId: string; frame: string }) => {
      if (!payload?.playerId || !payload?.frame) return;
      setRemoteFrames((prev) => ({
        ...prev,
        [payload.playerId]: payload.frame,
      }));
    };

    socket.on("connect", onConnect);
    socket.on("room:state", onRoomState);
    socket.on("room:error", onRoomError);
    socket.on("video:frame", onVideoFrame);
    socket.emit("room:get", code);

    return () => {
      socket.off("connect", onConnect);
      socket.off("room:state", onRoomState);
      socket.off("room:error", onRoomError);
      socket.off("video:frame", onVideoFrame);
    };
  }, [code]);

  // Initialize local camera + microphone + MediaPipe Hand Landmarker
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
        setMediaReady(true);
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
        await audioAnalyzer.attachStream(stream, (state) => {
          if (!cancelled) {
            setMicSuspended(state === "suspended");
          }
        });
        audioRef.current = audioAnalyzer;

        const localRecognizer = new HussLocalRecognizer(stream, {
          onPhraseDetected: () => {
            if (!cancelled) setVoiceDetected(true);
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

        const handTracker = new HussHandTracker();
        await handTracker.init();
        if (!cancelled) {
          handTrackerRef.current = handTracker;
          setHandsReady(true);
        } else {
          handTracker.dispose();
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
      localRecognizerRef.current?.stop();
      localRecognizerRef.current = null;
      handTrackerRef.current?.dispose();
      handTrackerRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  // Unlock suspended AudioContext on any user interaction (required for contenders joining without clicking)
  useEffect(() => {
    if (!micSuspended) return;

    const unlock = () => {
      void audioRef.current?.resume().then((running) => {
        if (running) setMicSuspended(false);
      });
    };

    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [micSuspended]);

  // Re-attach stream when video element mounts/updates
  useEffect(() => {
    if (videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [room?.status, room?.players.length, mediaReady]);

  // Stream compressed local camera frames to opponent
  useEffect(() => {
    if (!mediaReady || !room || room.players.length < 2 || room.status === "finished") {
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 135;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const socket = getSocket();
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL("image/jpeg", 0.45);
      socket.emit("video:frame", { code, frame });
    }, 250);

    return () => clearInterval(timer);
  }, [mediaReady, room?.status, room?.players.length, code]);

  // Keep voice recognition active in the lobby so players can verify the cue
  // before the match starts.
  useEffect(() => {
    if (!room || room.status === "finished") {
      setVoiceDetected(false);
      setLocalTelemetry(null);
      return;
    }

    let rafId = 0;
    let lastCheckMs = 0;
    let lastPreviewFrameMs = performance.now();
    let lastPreviewEmitMs = 0;
    let previewMeter = 0;
    const tick = (nowMs: number) => {
      if (nowMs - lastCheckMs >= 100) {
        lastCheckMs = nowMs;
        const microphoneIntensity = audioRef.current?.sampleIntensity() ?? 0;
        const voiceIntensity = localRecognizerRef.current?.consumeHussSignal(nowMs) ?? 0;
        setMicLevel(microphoneIntensity);
        const detected = voiceIntensity > 0;
        setVoiceDetected((current) => (current === detected ? current : detected));

        if (room.status === "lobby") {
          const dt = Math.min(0.1, Math.max(0.008, (nowMs - lastPreviewFrameMs) / 1000));
          lastPreviewFrameMs = nowMs;
          const motionIntensity =
            videoRef.current && handTrackerRef.current
              ? handTrackerRef.current.detectIntensity(videoRef.current, nowMs)
              : 0;
          const combinedRate = computeCombinedHussRate({
            audioIntensity: voiceIntensity,
            motionIntensity,
          });
          previewMeter = nextHussMeterValue(previewMeter, combinedRate, dt);

          if (nowMs - lastPreviewEmitMs >= 100) {
            lastPreviewEmitMs = nowMs;
            setLocalTelemetry({
              hussMeter: previewMeter,
              audioIntensity: microphoneIntensity,
              motionIntensity,
            });
          }
        }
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
    if (room?.status !== "playing") {
      setLocalTelemetry(null);
      return;
    }

    meterRef.current = 0;
    scoreRef.current = 0;

    const socket = getSocket();
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastEmitMs = 0;

    const tick = (nowMs: number) => {
      const dt = Math.min(0.1, Math.max(0.008, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const voiceIntensity =
        localRecognizerRef.current?.consumeHussSignal(nowMs) ?? 0;
      const microphoneIntensity = audioRef.current?.sampleIntensity() ?? 0;
      const motionIntensity =
        videoRef.current && handTrackerRef.current
          ? handTrackerRef.current.detectIntensity(videoRef.current, nowMs)
          : 0;

      const combinedRate = computeCombinedHussRate({
        audioIntensity: voiceIntensity,
        motionIntensity,
      });

      meterRef.current = nextHussMeterValue(meterRef.current, combinedRate, dt);
      scoreRef.current += combinedRate * 100 * dt;

      if (nowMs - lastEmitMs >= 100) {
        lastEmitMs = nowMs;
        setLocalTelemetry({
          hussMeter: meterRef.current,
          audioIntensity: microphoneIntensity,
          motionIntensity,
        });
        socket.emit("huss:telemetry", {
          code,
          hussMeter: meterRef.current,
          totalScore: scoreRef.current,
          audioIntensity: microphoneIntensity,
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
    void audioRef.current?.resume();
    if (!me) return;
    getSocket().emit("player:ready", { code, ready: !me.ready });
  };

  const startMatch = () => {
    void audioRef.current?.resume();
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
    void audioRef.current?.resume();
    getSocket().emit("match:rematch", { code });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/play"
          className="p5-menu-item-enter inline-flex -skew-x-12 items-center gap-2 border-2 border-[#f8f8fc] bg-[#090910] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#f8f8fc] shadow-[4px_4px_0px_#1f2363] transition hover:bg-[#880015]"
        >
          <ArrowLeft className="h-4 w-4 skew-x-12" />
          <span className="skew-x-12">Leave Room</span>
        </Link>

        <div
          className="p5-wedge-enter flex items-center gap-3 bg-[#f8f8fc] px-5 py-2 text-[#090910] shadow-[6px_6px_0px_#880015]"
          style={{ clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" }}
        >
          <span className="text-[11px] font-black uppercase tracking-widest text-[#1f2363]">
            Room
          </span>
          <span className="font-mono text-base font-black tracking-widest text-[#880015]">
            {code}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="border-2 border-[#090910] bg-[#090910] p-1 text-[#f8f8fc] transition hover:bg-[#880015]"
            aria-label="Copy room code"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <div className="-skew-x-12 border-2 border-[#f8f8fc] bg-[#090910] px-3.5 py-1.5 text-xs font-black uppercase tracking-wider text-[#f8f8fc] shadow-[4px_4px_0px_#1f2363]">
          <span className="inline-block skew-x-12">
            Hands:{" "}
            {handsReady ? (
              <span className="text-emerald-400">Ready</span>
            ) : (
              <span className="text-amber-300">Loading...</span>
            )}
          </span>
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
          <span className="inline-flex items-center gap-2">
            <span>
              Voice:{" "}
              {localVoiceStatus === "loading" ? (
                <span className="text-amber-300">Loading local voice model...</span>
              ) : localVoiceStatus === "ready" ? (
                <span className="text-emerald-400">Local voice ready</span>
              ) : (
                <span>Waiting for “huss”</span>
              )}
            </span>
            {voiceDetected && (
              <span className="font-black text-emerald-400">Huss Detected</span>
            )}
          </span>
        </div>
      </header>

      {roomError && (
        <div className="border-2 border-white bg-[#880015] p-4 text-center text-sm font-bold text-white shadow-[4px_4px_0px_#1F2363]">
          {roomError}{" "}
          <Link href="/play" className="underline">
            Return to Mode Select
          </Link>
        </div>
      )}

      {mediaError && (
        <div className="border-2 border-amber-300 bg-[#1F2363] p-4 text-xs font-semibold text-amber-200 shadow-[4px_4px_0px_#000]">
          {mediaError}
        </div>
      )}

      {micSuspended && !mediaError && (
        <button
          type="button"
          onClick={() => {
            void audioRef.current?.resume().then((running) => {
              if (running) setMicSuspended(false);
            });
          }}
          className="p5-btn-primary px-4 py-3 text-center text-xs font-black uppercase tracking-wider"
        >
          Microphone audio paused by browser autoplay policy — click or tap here to activate your mic meter.
        </button>
      )}

      {!room ? (
        <div className="p5-card p-8 text-center text-sm font-bold uppercase tracking-wider text-zinc-300">
          Connecting to room <span className="font-mono text-amber-300">{code}</span>...
        </div>
      ) : room.status === "finished" ? (
        <section className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6">
          <div
            className={`p5-wedge-enter flex w-full flex-col items-center gap-2 px-8 py-7 text-center text-[#090910] shadow-[10px_10px_0px_#880015] ${
              me && winner && me.id !== winner.id
                ? "bg-[#dce7ff]"
                : "bg-[#f8f8fc]"
            }`}
            style={{ clipPath: "polygon(2% 0, 100% 4%, 98% 100%, 0 96%)" }}
          >
            <div className="mb-1 inline-flex -skew-x-12 border-2 border-[#090910] bg-[#880015] p-2.5 text-[#f8f8fc] shadow-[4px_4px_0px_#1f2363]">
              <Trophy className="h-7 w-7 skew-x-12 text-amber-300" />
            </div>
            <h2 className="text-3xl font-black italic uppercase tracking-tight text-[#090910] sm:text-5xl">
              {me && winner ? (
                me.id === winner.id ? (
                  <>
                    YOU <span className="text-[#880015]">WIN!</span>
                  </>
                ) : (
                  <>
                    YOU <span className="text-[#880015]">LOSE</span>
                  </>
                )
              ) : winner ? (
                <>
                  {winner.nickname}{" "}
                  <span className="text-[#880015]">WINS!</span>
                </>
              ) : (
                "MATCH FINISHED"
              )}
            </h2>
            {winner && (
              <p className="mt-2 bg-[#090910] px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#f8f8fc]">
                Match winner: {winner.nickname}
              </p>
            )}
          </div>

          <div className="grid w-full gap-3 sm:grid-cols-2">
            {room.players.map((player) => {
              const isMe = player.id === socketId;
              const isWinner = player.id === room.winnerId;
              return (
                <article
                  key={player.id}
                  className={`border-2 p-4 text-white shadow-[4px_4px_0px_#090910] ${
                    isWinner
                      ? "border-amber-300 bg-[#880015]"
                      : "border-white/40 bg-[#1f2363]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/30 pb-2">
                    <h3 className="truncate text-sm font-black uppercase tracking-wider">
                      {player.nickname}
                      {isMe && <span className="ml-2 text-amber-300">YOU</span>}
                    </h3>
                    <span className="shrink-0 text-[10px] font-black uppercase tracking-widest text-amber-300">
                      {isWinner ? "Winner" : "Runner-up"}
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-2xl font-black">
                    {player.totalScore.toLocaleString()}
                    <span className="ml-2 text-[10px] uppercase tracking-wider text-white/70">
                      Score
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase tracking-wider text-white/80">
                    Peak Huss: {player.peakHuss}% <span className="mx-1">•</span>{" "}
                    Streak: {player.streak}
                  </p>
                </article>
              );
            })}
          </div>

          <LiveLeaderboard />

          <div className="p5-menu-item-enter flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={requestRematch}
              className="p5-btn-primary inline-flex -skew-x-12 items-center gap-2 px-6 py-2.5 text-sm font-black uppercase tracking-wider"
            >
              <RotateCcw className="h-4 w-4 skew-x-12" />
              <span className="skew-x-12">Rematch</span>
            </button>
            <Link
              href="/play"
              className="p5-btn-secondary px-5 py-2.5 text-sm font-bold uppercase tracking-wider"
            >
              Mode Select
            </Link>
            <Link
              href="/"
              className="p5-btn-dark px-5 py-2.5 text-sm font-bold uppercase tracking-wider"
            >
              Main Menu
            </Link>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-6">
          {(room.status === "countdown" || room.status === "playing") && (
            <div className="flex items-center justify-center">
              <div className="-skew-x-6 border-2 border-white bg-[#880015] px-7 py-2 font-mono text-2xl font-black uppercase tracking-widest text-white shadow-[5px_5px_0px_#1F2363]">
                <span className="inline-block skew-x-6">
                  {room.status === "countdown"
                    ? room.countdownRemaining > 0
                      ? `GET READY: ${room.countdownRemaining}`
                      : "HUSS!"
                    : `00:${String(room.timeRemaining).padStart(2, "0")}`}
                </span>
              </div>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {room.players.map((player) => {
              const isMe = player.id === socketId;
              return (
                <div
                  key={player.id}
                  className={`${
                    isMe ? "p5-card-crimson" : "p5-card-indigo"
                  } flex flex-col gap-4 p-5`}
                >
                  <div className="flex items-center justify-between border-b border-white/20 pb-2 text-xs">
                    <span className="font-black uppercase tracking-wider text-white">
                      {player.nickname}{" "}
                      {isMe && (
                        <span className="ml-1 bg-[#880015] px-1.5 py-0.5 text-[10px] text-white">
                          YOU
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      {player.streak >= 2 && (
                        <span className="inline-flex items-center gap-1 bg-[#880015] px-2 py-0.5 font-bold text-white ring-1 ring-white/70">
                          <Flame className="h-3 w-3 text-amber-300" />
                          {player.streak}
                        </span>
                      )}
                      {room.status === "lobby" && (
                        <span
                          className={`px-2 py-0.5 font-black uppercase tracking-wider ${
                            player.ready
                              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400"
                              : "bg-white/10 text-zinc-400"
                          }`}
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
                      className="aspect-video w-full -scale-x-100 border-2 border-white/80 bg-[#090910] object-cover"
                    />
                  ) : remoteFrames[player.id] ? (
                    <img
                      src={remoteFrames[player.id]}
                      alt={`${player.nickname} live camera`}
                      className="aspect-video w-full -scale-x-100 border-2 border-white/80 bg-[#090910] object-cover"
                    />
                  ) : (
                    <div className="flex aspect-video flex-col items-center justify-center gap-2 border-2 border-dashed border-white/30 bg-[#090910] text-xs font-bold uppercase tracking-wider text-zinc-400">
                      <Camera className="h-5 w-5" />
                      <span>Opponent Live Telemetry</span>
                    </div>
                  )}

                  <HussMeter
                    nickname={player.nickname}
                    value={
                      isMe && localTelemetry ? localTelemetry.hussMeter : player.hussMeter
                    }
                    streak={player.streak}
                    audioIntensity={
                      isMe && localTelemetry
                        ? localTelemetry.audioIntensity
                        : player.audioIntensity
                    }
                    motionIntensity={
                      isMe && localTelemetry
                        ? localTelemetry.motionIntensity
                        : player.motionIntensity
                    }
                  />
                </div>
              );
            })}

            {room.players.length < 2 && (
              <div className="p5-card flex flex-col items-center justify-center border-dashed p-8 text-center">
                <p className="text-sm font-black uppercase tracking-wider text-white">
                  Waiting for Opponent...
                </p>
                <p className="mt-2 text-xs text-zinc-300">
                  Share room code{" "}
                  <span className="bg-[#880015] px-2 py-0.5 font-mono font-black text-amber-300">
                    {code}
                  </span>{" "}
                  to start the 1v1 duel.
                </p>
              </div>
            )}
          </div>

          {room.status === "lobby" && me && (
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={toggleReady}
                className={
                  me.ready
                    ? "p5-btn-secondary px-6 py-2.5 text-sm font-black uppercase tracking-wider"
                    : "p5-btn-dark px-6 py-2.5 text-sm font-black uppercase tracking-wider"
                }
              >
                {me.ready ? "Ready!" : "Mark Ready"}
              </button>

              {me.isHost && (
                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={startMatch}
                  className="p5-btn-primary inline-flex items-center gap-2 px-8 py-2.5 text-sm font-black uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-40"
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
