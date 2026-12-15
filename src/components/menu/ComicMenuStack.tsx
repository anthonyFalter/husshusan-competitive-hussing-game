"use client";

import Link from "next/link";

export type MenuItemId = "play" | "settings" | "credits";

export interface ZineMenuItem {
  id: MenuItemId;
  letters: { char: string; invert?: boolean; tilt?: string }[];
  href: string;
  actionCue: string;
  glyph: "play" | "settings" | "credits";
  wedgePolygon: string;
  angleClass: string;
}

export const COMIC_MENU_ITEMS: ZineMenuItem[] = [
  {
    id: "play",
    letters: [
      { char: "P", tilt: "-rotate-3" },
      { char: "L" },
      { char: "A", invert: true, tilt: "rotate-3" },
      { char: "Y", tilt: "-rotate-2" },
    ],
    href: "/play",
    actionCue: "ENTER 1V1 ARENA",
    glyph: "play",
    wedgePolygon: "polygon(0% 0%, 100% 16%, 93% 100%, 3% 86%)",
    angleClass: "-rotate-[4deg]",
  },
  {
    id: "settings",
    letters: [
      { char: "S", tilt: "rotate-2" },
      { char: "E" },
      { char: "T", invert: true, tilt: "-rotate-3" },
      { char: "T" },
      { char: "I", tilt: "rotate-2" },
      { char: "N" },
      { char: "G", tilt: "-rotate-2" },
      { char: "S" },
    ],
    href: "/settings",
    actionCue: "MIC & CAM CALIBRATION",
    glyph: "settings",
    wedgePolygon: "polygon(2% 14%, 97% 0%, 100% 88%, 0% 100%)",
    angleClass: "rotate-[1.5deg] translate-x-6",
  },
  {
    id: "credits",
    letters: [
      { char: "C", tilt: "-rotate-2" },
      { char: "R" },
      { char: "E", tilt: "rotate-3" },
      { char: "D", invert: true, tilt: "-rotate-3" },
      { char: "I" },
      { char: "T", tilt: "rotate-2" },
      { char: "S" },
    ],
    href: "/credits",
    actionCue: "MEET THE CREATORS",
    glyph: "credits",
    wedgePolygon: "polygon(0% 10%, 100% 0%, 92% 92%, 4% 100%)",
    angleClass: "-rotate-[2deg] translate-x-2",
  },
];

function GeometricGlyph({
  type,
  active,
}: {
  type: ZineMenuItem["glyph"];
  active: boolean;
}) {
  const strokeColor = active ? "#00e08e" : "#f5f5f5";
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] bg-[#090a0d] transition-transform duration-150 group-hover:scale-110 ${
        active ? "border-[#00e08e]" : "border-[#f5f5f5]"
      }`}
    >
      <svg viewBox="0 0 28 28" className="h-5 w-5" aria-hidden="true">
        {type === "play" && (
          <polygon
            points="8,5 23,14 8,23"
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinejoin="round"
          />
        )}
        {type === "settings" && (
          <rect
            x="6"
            y="6"
            width="16"
            height="16"
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            transform="rotate(45 14 14)"
          />
        )}
        {type === "credits" && (
          <polygon
            points="14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </span>
  );
}

interface ComicMenuStackProps {
  activeId: MenuItemId;
  onSelect: (id: MenuItemId) => void;
}

export function ComicMenuStack({ activeId, onSelect }: ComicMenuStackProps) {
  return (
    <nav aria-label="Main Menu" className="relative z-30 flex w-full max-w-lg flex-col gap-7">
      {COMIC_MENU_ITEMS.map((item, index) => {
        const isActive = item.id === activeId;

        return (
          <div
            key={item.id}
            style={{ animationDelay: `${index * 80}ms` }}
            className={`animate-zine-slam relative ${item.angleClass}`}
          >
            {/* Active Chaotic Manga Border Effects: Halftone Aura + Spiky Emerald/White Burst */}
            {isActive && (
              <div
                key={`fx-${item.id}`}
                aria-hidden="true"
                className="animate-manga-rattle pointer-events-none absolute -inset-x-6 -inset-y-4 z-0"
              >
                {/* Halftone Screentone Shadow Strip */}
                <div
                  className="absolute -bottom-3 -left-3 -right-2 top-3 opacity-85"
                  style={{
                    backgroundImage: "radial-gradient(circle, #00e08e 2px, transparent 2.2px)",
                    backgroundSize: "8px 8px",
                    clipPath: "polygon(0% 14%, 100% 0%, 96% 100%, 4% 88%)",
                  }}
                />
                {/* Jagged Manga Action Spikes Bursting off the Button Edges */}
                <svg
                  viewBox="0 0 520 130"
                  preserveAspectRatio="none"
                  className="animate-zine-shard absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)]"
                >
                  <polygon
                    points="8,24 62,4 94,18 175,2 214,16 320,0 374,18 486,4 516,42 492,72 518,108 438,124 388,110 284,128 228,112 114,126 64,108 2,118 22,74"
                    fill="#00e08e"
                    stroke="#090a0d"
                    strokeWidth="4"
                    strokeLinejoin="miter"
                  />
                </svg>
                {/* Stark White Offset Razor Backing */}
                <div
                  className="animate-zine-shard absolute bottom-0 left-1 right-1 top-3 bg-[#f5f5f5]"
                  style={{
                    clipPath: "polygon(0% 10%, 100% 0%, 95% 100%, 3% 90%)",
                    animationDelay: "30ms",
                  }}
                />
              </div>
            )}

            {/* Main Tapered Obsidian Ink Razor Wedge */}
            <div
              className={`relative z-10 transition-transform duration-150 ${
                isActive ? "translate-x-4 scale-[1.06]" : "hover:translate-x-2"
              }`}
            >
              <div
                className={`p-[4px] transition-colors duration-150 ${
                  isActive ? "bg-[#f5f5f5]" : "bg-[#f5f5f5]/75"
                }`}
                style={{ clipPath: item.wedgePolygon }}
              >
                <Link
                  id={`menu-link-${item.id}`}
                  href={item.href}
                  onMouseEnter={() => onSelect(item.id)}
                  onFocus={() => onSelect(item.id)}
                  style={{ clipPath: item.wedgePolygon }}
                  className="group flex w-full items-center gap-4 bg-[#090a0d] px-7 py-4 text-[#f5f5f5] transition-colors duration-150 hover:bg-[#14171f]"
                >
                  <GeometricGlyph type={item.glyph} active={isActive} />

                  {/* Modern Comic Cut-Out Ransom Lettering */}
                  <span className="font-poster flex items-center gap-[2px] text-5xl uppercase leading-none tracking-[0.04em] sm:text-6xl">
                    {item.letters.map((l, idx) => (
                      <span
                        key={idx}
                        className={`inline-block transition-transform duration-150 ${l.tilt ?? ""} ${
                          l.invert
                            ? isActive
                              ? "bg-[#00e08e] px-1.5 py-0.5 text-[#090a0d]"
                              : "bg-[#f5f5f5] px-1.5 py-0.5 text-[#090a0d]"
                            : "text-[#f5f5f5]"
                        }`}
                      >
                        {l.char}
                      </span>
                    ))}
                  </span>
                </Link>
              </div>
            </div>

            {/* Sharp Tilted Action Strip Beneath Active Wedge */}
            {isActive && (
              <div
                aria-hidden="true"
                className="animate-zine-shard pointer-events-none absolute -bottom-5 left-12 z-40 -rotate-1 border-[3px] border-[#090a0d] bg-[#f5f5f5] px-3 py-0.5 shadow-[4px_4px_0px_#00e08e]"
              >
                <span className="font-punch text-xs uppercase tracking-[0.08em] text-[#090a0d]">
                  {item.actionCue}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
