"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Swords, Users } from "lucide-react";
import { getSocket } from "@/lib/socket/client";
import { loadLocalStreak, loadNickname, saveNickname } from "@/lib/settings";

type ModeTab = "1v1" | "2v2" | "join";

export default function PlayPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ModeTab>("1v1");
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

  const modeTabs: { id: ModeTab; label: string; tag: string }[] = [
    { id: "1v1", label: "1v1 Solo", tag: "★" },
    { id: "2v2", label: "2v2 Duos", tag: "LOCKED" },
    { id: "join", label: "Join Room", tag: "CODE" },
  ];

  return (
    <main className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden px-4 py-8 sm:px-8 lg:px-14">
      {/* Background P5 diagonal slash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
      >
        <div className="absolute -left-24 top-1/2 h-[140%] w-1/2 -translate-y-1/2 -rotate-12 bg-[#090910]/90" />
        <div className="absolute right-[-10%] top-[-15%] h-[130%] w-[58%] rotate-[-8deg] bg-[#1f2363]/20" />
      </div>

      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
        <Link
          href="/"
          className="p5-menu-item-enter inline-flex -skew-x-12 items-center gap-2 border-2 border-[#f8f8fc] bg-[#090910] px-5 py-2.5 text-sm font-black uppercase tracking-wider text-[#f8f8fc] shadow-[5px_5px_0px_#1f2363] transition hover:bg-[#880015]"
        >
          <ArrowLeft className="h-4 w-4 skew-x-12" />
          <span className="skew-x-12">Main Menu</span>
        </Link>

        <div
          className="p5-wedge-enter bg-[#f8f8fc] px-7 py-2 text-[#090910] shadow-[6px_6px_0px_#880015]"
          style={{ clipPath: "polygon(6% 0, 100% 0, 94% 100%, 0 100%)" }}
        >
          <span className="text-xl font-black italic uppercase tracking-tight sm:text-2xl">
            Select <span className="text-[#880015]">Mode</span>
          </span>
        </div>
      </header>

      {/* Main Asymmetric P5 Layout */}
      <div className="relative mx-auto my-auto flex w-full max-w-7xl flex-col items-stretch justify-between gap-10 py-8 lg:flex-row lg:items-center lg:gap-6">
        {/* LEFT: Angled Jagged Mode Selector + Display Name */}
        <div className="relative z-20 flex w-full max-w-md flex-col gap-5 lg:w-[40%]">
          <div className="p5-menu-item-enter flex flex-col gap-1.5">
            <label className="text-xs font-black uppercase tracking-widest text-[#f8f8fc]">
              Display Name
            </label>
            <input
              type="text"
              maxLength={20}
              placeholder="e.g. TurboHusser"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full -skew-x-6 border-2 border-[#f8f8fc] bg-[#090910] px-4 py-3 text-sm font-bold text-[#f8f8fc] shadow-[5px_5px_0px_#1f2363] outline-none transition focus:shadow-[5px_5px_0px_#880015]"
            />
          </div>

          <nav aria-label="Game Modes" className="flex flex-col gap-3.5">
            {modeTabs.map((tab, index) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setError(null);
                  }}
                  onMouseEnter={() => setActiveTab(tab.id)}
                  style={{ animationDelay: `${(index + 1) * 70}ms` }}
                  className={`p5-menu-item-enter group relative flex items-center justify-between px-7 py-4 text-left transition-all duration-150 ${
                    isActive
                      ? "p5-menu-item-active bg-[#880015] text-[#f8f8fc] shadow-[8px_8px_0px_#1f2363]"
                      : "bg-[#090910] text-[#f8f8fc] shadow-[6px_6px_0px_#1f2363] hover:bg-[#c40020]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-3 top-0 h-full w-3 transition-colors duration-150 ${
                      isActive
                        ? "bg-[#f8f8fc]"
                        : "bg-[#1f2363] group-hover:bg-[#f8f8fc]"
                    }`}
                    style={{
                      clipPath:
                        "polygon(100% 0, 0 18%, 65% 42%, 0 68%, 100% 100%)",
                    }}
                  />

                  <span className="skew-x-12 text-2xl font-black uppercase tracking-tight sm:text-3xl">
                    {tab.label}
                  </span>

                  <span
                    className={`skew-x-12 text-xs font-black uppercase tracking-widest ${
                      isActive ? "text-[#f8f8fc]" : "text-[#3c44a8] group-hover:text-[#f8f8fc]"
                    }`}
                  >
                    {tab.tag}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* RIGHT: Tapered P5 Wedge Action Panel + Starburst */}
        <section
          aria-label="Mode Details"
          className="p5-wedge-enter relative z-10 flex flex-1 items-center justify-end"
        >
          {/* Rotating Starburst Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[-2rem] top-1/2 -z-10 h-[320px] w-[320px] -translate-y-1/2 sm:h-[400px] sm:w-[400px]"
          >
            <svg
              viewBox="0 0 200 200"
              className="p5-star-orbit h-full w-full opacity-85"
            >
              <polygon
                points="100,6 122,68 188,68 134,108 154,172 100,134 46,172 66,108 12,68 78,68"
                fill="#1f2363"
                stroke="#f8f8fc"
                strokeWidth="3"
              />
              <polygon
                points="100,26 116,74 166,74 126,104 142,152 100,122 58,152 74,104 34,74 84,74"
                fill="#880015"
              />
            </svg>
          </div>

          <div
            className="relative w-full bg-[#f8f8fc] px-7 py-8 text-[#090910] shadow-[10px_10px_0px_#880015] sm:px-12 sm:py-10"
            style={{
              clipPath: "polygon(0 4%, 100% 0, 100% 100%, 0 96%)",
            }}
          >
            {activeTab === "1v1" && (
              <div className="flex flex-col items-end text-right">
                <div className="mb-2 inline-flex -skew-x-12 items-center gap-2 bg-[#880015] px-3 py-1 text-xs font-black uppercase tracking-widest text-[#f8f8fc]">
                  <Swords className="h-3.5 w-3.5 skew-x-12" />
                  <span className="skew-x-12">Head-to-Head</span>
                </div>
                <h2 className="text-4xl font-black italic uppercase leading-none tracking-tighter text-[#090910] sm:text-6xl">
                  1v1 <span className="text-[#880015]">SOLO</span>
                </h2>
                <p className="mt-3 max-w-md text-sm font-bold text-[#1f2363]">
                  Create a Kahoot-style room code and challenge a friend in
                  real-time mic + webcam hussing.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreate1v1}
                  className="p5-btn-primary mt-6 -skew-x-12 px-8 py-3.5 text-base font-black uppercase tracking-wider disabled:opacity-50"
                >
                  <span className="inline-block skew-x-12">
                    {busy ? "Creating..." : "Create 1v1 Room"}
                  </span>
                </button>
              </div>
            )}

            {activeTab === "2v2" && (
              <div className="flex flex-col items-end text-right">
                <div className="mb-2 inline-flex -skew-x-12 items-center gap-2 bg-[#1f2363] px-3 py-1 text-xs font-black uppercase tracking-widest text-[#f8f8fc]">
                  <Lock className="h-3.5 w-3.5 skew-x-12" />
                  <span className="skew-x-12">Coming Soon</span>
                </div>
                <h2 className="text-4xl font-black italic uppercase leading-none tracking-tighter text-[#090910] sm:text-6xl">
                  2v2 <span className="text-[#1f2363]">DUOS</span>
                </h2>
                <p className="mt-3 max-w-md text-sm font-bold text-zinc-700">
                  Team-based hussing battles with combined meters. Reserved for
                  a future release.
                </p>
                <button
                  type="button"
                  disabled
                  className="mt-6 -skew-x-12 cursor-not-allowed border-2 border-[#090910] bg-zinc-300 px-8 py-3.5 text-base font-black uppercase tracking-wider text-zinc-600"
                >
                  <span className="inline-flex skew-x-12 items-center gap-2">
                    <Users className="h-4 w-4" />
                    Future Release
                  </span>
                </button>
              </div>
            )}

            {activeTab === "join" && (
              <form
                onSubmit={handleJoinRoom}
                className="flex flex-col items-end text-right"
              >
                <div className="mb-2 inline-flex -skew-x-12 items-center gap-2 bg-[#1f2363] px-3 py-1 text-xs font-black uppercase tracking-widest text-[#f8f8fc]">
                  <span className="skew-x-12">Enter Code</span>
                </div>
                <h2 className="text-4xl font-black italic uppercase leading-none tracking-tighter text-[#090910] sm:text-6xl">
                  JOIN <span className="text-[#880015]">ROOM</span>
                </h2>
                <div className="mt-5 flex w-full max-w-md flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="HUSS42"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="flex-1 -skew-x-6 border-2 border-[#090910] bg-[#090910] px-4 py-3 font-mono text-base font-black uppercase tracking-widest text-[#f8f8fc] outline-none focus:border-[#880015]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="p5-btn-secondary -skew-x-6 px-7 py-3 text-sm font-black uppercase tracking-wider disabled:opacity-50"
                  >
                    <span className="inline-block skew-x-6">
                      {busy ? "Joining..." : "Join"}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {error && (
              <p className="mt-4 border-r-4 border-[#880015] bg-[#880015]/15 px-3 py-1.5 text-right text-xs font-black text-[#880015]">
                {error}
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="h-4" />
    </main>
  );
}
