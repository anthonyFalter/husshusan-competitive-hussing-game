"use client";

import { useState } from "react";
import Link from "next/link";

type MenuItem = {
  id: "play" | "settings" | "credits";
  label: string;
  href: string;
  subtitle: string;
};

const MENU_ITEMS: MenuItem[] = [
  {
    id: "play",
    label: "Play",
    href: "/play",
    subtitle: "Enter a room and huss head-to-head",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    subtitle: "Calibrate mic, camera, and sensitivity",
  },
  {
    id: "credits",
    label: "Credits",
    href: "/credits",
    subtitle: "Meet the creators and open-source stack",
  },
];

export default function HomePage() {
  const [activeId, setActiveId] = useState<MenuItem["id"]>("play");
  const activeItem =
    MENU_ITEMS.find((item) => item.id === activeId) ?? MENU_ITEMS[0];

  return (
    <main className="relative flex min-h-screen w-full items-center overflow-hidden px-4 py-8 sm:px-8 lg:px-14">
      {/* Background P5 diagonal slash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
      >
        <div className="absolute -left-24 top-1/2 h-[140%] w-1/2 -translate-y-1/2 -rotate-12 bg-[#090910]/90" />
        <div className="absolute right-[-10%] top-[-15%] h-[130%] w-[58%] rotate-[-8deg] bg-[#1f2363]/20" />
      </div>

      <div className="relative mx-auto flex w-full max-w-7xl flex-col items-stretch justify-between gap-10 lg:flex-row lg:items-center lg:gap-0">
        {/* LEFT SIDE: Angled Jagged P5 Menu Stack */}
        <nav
          aria-label="Main Menu"
          className="relative z-20 flex w-full max-w-md flex-col gap-3.5 lg:w-[38%]"
        >
          {MENU_ITEMS.map((item, index) => {
            const isActive = item.id === activeId;
            return (
              <Link
                key={item.id}
                href={item.href}
                onMouseEnter={() => setActiveId(item.id)}
                onFocus={() => setActiveId(item.id)}
                style={{ animationDelay: `${index * 70}ms` }}
                className={`p5-menu-item-enter group relative flex items-center justify-between px-7 py-4 transition-all duration-150 ${
                  isActive
                    ? "p5-menu-item-active bg-[#880015] text-[#f8f8fc] shadow-[8px_8px_0px_#1f2363]"
                    : "bg-[#090910] text-[#f8f8fc] shadow-[6px_6px_0px_#1f2363] hover:bg-[#c40020]"
                }`}
              >
                {/* Jagged P5 white/crimson left edge accent */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-3 top-0 h-full w-3 transition-colors duration-150 ${
                    isActive ? "bg-[#f8f8fc]" : "bg-[#1f2363] group-hover:bg-[#f8f8fc]"
                  }`}
                  style={{
                    clipPath:
                      "polygon(100% 0, 0 18%, 65% 42%, 0 68%, 100% 100%)",
                  }}
                />

                {/* Secondary indigo offset bar on active */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1.5 left-4 right-2 -z-10 h-2 bg-[#3c44a8]"
                  />
                )}

                <span className="skew-x-12 text-3xl font-black uppercase tracking-tight sm:text-4xl">
                  {item.label}
                </span>

                <span
                  aria-hidden="true"
                  className={`skew-x-12 text-xl font-black transition-transform duration-150 ${
                    isActive
                      ? "translate-x-1 text-[#f8f8fc]"
                      : "text-[#3c44a8] group-hover:translate-x-1 group-hover:text-[#f8f8fc]"
                  }`}
                >
                  ★
                </span>
              </Link>
            );
          })}
        </nav>

        {/* CENTER-RIGHT: Tapered P5 Wedge + Biggest Title on the Right Side */}
        <section
          aria-label="Game Title"
          className="p5-wedge-enter relative z-10 flex flex-1 items-center justify-end lg:-ml-8"
        >
          {/* Right-side P5 Starburst & Circle Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[-2rem] top-1/2 -z-10 h-[340px] w-[340px] -translate-y-1/2 sm:h-[430px] sm:w-[430px]"
          >
            {/* Outer rotating star ring */}
            <svg
              viewBox="0 0 200 200"
              className="p5-star-orbit h-full w-full opacity-90"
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
            {/* Center dark medallion */}
            <div className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[#f8f8fc] bg-[#090910] shadow-[0_0_0_8px_#1f2363] sm:h-72 sm:w-72" />
          </div>

          {/* Tapered Paper Wedge Banner */}
          <div
            className="relative w-full bg-[#f8f8fc] px-6 py-8 text-[#090910] shadow-[10px_10px_0px_#880015] sm:px-10 sm:py-10 lg:pl-14 lg:pr-12"
            style={{
              clipPath: "polygon(0 0, 100% 18%, 100% 82%, 0 100%)",
            }}
          >
            <div className="flex flex-col items-end text-right">
              <h1 className="text-5xl font-black italic uppercase leading-[0.9] tracking-tighter text-[#090910] sm:text-7xl xl:text-8xl">
                HUSS
                <span className="text-[#880015]">HUSSAN</span>
              </h1>
              <p className="mt-3 bg-[#090910] px-3 py-1 text-sm font-bold text-[#f8f8fc] sm:text-base">
                {activeItem.subtitle}
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
