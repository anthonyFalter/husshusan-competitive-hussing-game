"use client";

import type { MenuItemId } from "./ComicMenuStack";

interface ComicArenaBackdropProps {
  parallaxX: number;
  parallaxY: number;
  activeId: MenuItemId;
}

interface DriftingSquare {
  id: string;
  size: number;
  left: string;
  duration: number;
  delay: number;
  variant:
    | "solid-ink"
    | "outline-ink"
    | "solid-emerald"
    | "halftone-ink"
    | "outline-white"
    | "outline-emerald";
  reverse?: boolean;
}

const RIGHT_PANEL_SQUARES: DriftingSquare[] = [
  { id: "r1", size: 142, left: "6%", duration: 15, delay: -2, variant: "solid-ink" },
  { id: "r2", size: 94, left: "24%", duration: 12, delay: -7, variant: "outline-ink", reverse: true },
  { id: "r3", size: 68, left: "42%", duration: 10, delay: -4, variant: "solid-emerald" },
  { id: "r4", size: 156, left: "60%", duration: 18, delay: -11, variant: "halftone-ink" },
  { id: "r5", size: 80, left: "78%", duration: 11, delay: -3, variant: "solid-ink", reverse: true },
  { id: "r6", size: 52, left: "16%", duration: 9, delay: -6, variant: "solid-emerald", reverse: true },
  { id: "r7", size: 118, left: "34%", duration: 14, delay: -10, variant: "solid-ink" },
  { id: "r8", size: 86, left: "52%", duration: 13, delay: -1, variant: "outline-ink", reverse: true },
  { id: "r9", size: 56, left: "70%", duration: 9.5, delay: -8, variant: "solid-emerald" },
  { id: "r10", size: 130, left: "86%", duration: 16, delay: -5, variant: "halftone-ink", reverse: true },
  { id: "r11", size: 44, left: "46%", duration: 8.5, delay: -3.5, variant: "outline-ink" },
  { id: "r12", size: 104, left: "12%", duration: 13.5, delay: -12, variant: "outline-ink", reverse: true },
];

const LEFT_PANEL_SQUARES: DriftingSquare[] = [
  { id: "l1", size: 124, left: "6%", duration: 17, delay: -4, variant: "outline-white" },
  { id: "l2", size: 70, left: "24%", duration: 12, delay: -9, variant: "outline-emerald", reverse: true },
  { id: "l3", size: 98, left: "42%", duration: 15, delay: -2, variant: "outline-white", reverse: true },
  { id: "l4", size: 54, left: "14%", duration: 10, delay: -7, variant: "solid-emerald" },
  { id: "l5", size: 138, left: "56%", duration: 19, delay: -13, variant: "outline-white" },
  { id: "l6", size: 62, left: "34%", duration: 11, delay: -5, variant: "outline-emerald" },
];

function getSquareStyle(sq: DriftingSquare): React.CSSProperties {
  const animName = sq.reverse ? "zine-drift-spin-reverse" : "zine-drift-spin";
  const base: React.CSSProperties = {
    left: sq.left,
    top: 0,
    width: `${sq.size}px`,
    height: `${sq.size}px`,
    animation: `${animName} ${sq.duration}s linear infinite`,
    animationDelay: `${sq.delay}s`,
  };

  switch (sq.variant) {
    case "solid-ink":
      return { ...base, backgroundColor: "#090a0d", border: "4px solid #090a0d" };
    case "outline-ink":
      return { ...base, backgroundColor: "transparent", border: "5px solid #090a0d" };
    case "solid-emerald":
      return { ...base, backgroundColor: "#00e08e", border: "4px solid #090a0d" };
    case "halftone-ink":
      return {
        ...base,
        backgroundColor: "#f5f5f5",
        backgroundImage: "radial-gradient(circle, #090a0d 2.2px, transparent 2.4px)",
        backgroundSize: "9px 9px",
        border: "5px solid #090a0d",
      };
    case "outline-white":
      return {
        ...base,
        backgroundColor: "transparent",
        border: "4px solid rgba(245, 245, 245, 0.18)",
      };
    case "outline-emerald":
      return {
        ...base,
        backgroundColor: "transparent",
        border: "4px solid rgba(0, 224, 142, 0.34)",
      };
  }
}

export function ComicArenaBackdrop({
  parallaxX,
  parallaxY,
  activeId,
}: ComicArenaBackdropProps) {
  const spikeAccent = activeId === "credits" ? "#f5f5f5" : "#00e08e";

  return (
    <>
      {/* HIGH-CONTRAST ACTION-COMIC BACKGROUND STAGE */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#090a0d]"
      >
        {/* RIGHT HALF: Stark White Comic Stage with Moving & Rotating Squares + Edge Halftones */}
        <div
          className="absolute -inset-y-8 right-0 w-[64%] overflow-hidden bg-[#f5f5f5]"
          style={{
            clipPath: "polygon(24% 0%, 100% 0%, 100% 100%, 4% 100%)",
          }}
        >
          {/* Manga Screentone Halftone along Right Edge */}
          <div
            className="manga-halftone-ink absolute inset-y-0 right-0 w-48 opacity-35"
            style={{
              maskImage: "linear-gradient(to left, black 12%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to left, black 12%, transparent 100%)",
            }}
          />
          {/* Top Emerald Halftone Fade */}
          <div
            className="absolute inset-x-0 top-0 h-32 opacity-40"
            style={{
              backgroundImage: "radial-gradient(circle, #00e08e 2px, transparent 2.2px)",
              backgroundSize: "8px 8px",
              maskImage: "linear-gradient(to bottom, black 5%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 5%, transparent 100%)",
            }}
          />

          <div
            className="relative h-full w-full transition-transform duration-200 ease-out"
            style={{
              transform: `translate(${parallaxX * 16}px, ${parallaxY * 12}px)`,
            }}
          >
            {RIGHT_PANEL_SQUARES.map((sq) => (
              <div
                key={sq.id}
                className="absolute will-change-transform"
                style={getSquareStyle(sq)}
              />
            ))}
          </div>
        </div>

        {/* LEFT HALF: Deep Obsidian with Moving Outline Squares, Speed Slashes & Halftone Edge */}
        <div
          className="absolute -inset-y-8 left-[-24px] w-[64%] overflow-hidden transition-transform duration-200 ease-out"
          style={{
            transform: `translate(${parallaxX * -10}px, ${parallaxY * -8}px)`,
          }}
        >
          {/* Crisp Electric Emerald Diagonal Seam Strip (no middle lightning bolt) */}
          <div
            className="absolute inset-0 bg-[#00e08e]"
            style={{
              clipPath: "polygon(0% 0%, 95% 0%, 71% 100%, 0% 100%)",
            }}
          />
          {/* Primary Obsidian Ink Panel */}
          <div
            className="absolute inset-0 overflow-hidden bg-[#090a0d]"
            style={{
              clipPath: "polygon(0% 0%, 91% 0%, 67% 100%, 0% 100%)",
            }}
          >
            {/* Left-Edge White Halftone Fade */}
            <div
              className="manga-halftone-chalk absolute inset-y-0 left-0 w-48 opacity-45"
              style={{
                maskImage: "linear-gradient(to right, black 15%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(to right, black 15%, transparent 100%)",
              }}
            />

            {LEFT_PANEL_SQUARES.map((sq) => (
              <div
                key={sq.id}
                className="absolute will-change-transform"
                style={getSquareStyle(sq)}
              />
            ))}

            {/* Kinetic Diagonal Action Bands on Left Field */}
            <div
              className="absolute left-[-8%] top-[14%] h-[22%] w-[95%] -rotate-12 bg-[#00e08e]/12"
              style={{
                clipPath: "polygon(0% 18%, 100% 0%, 96% 100%, 0% 76%)",
              }}
            />
            <div
              className="absolute left-[-12%] top-[58%] h-[14%] w-[88%] -rotate-12 bg-[#f5f5f5]/8"
              style={{
                clipPath: "polygon(0% 0%, 100% 35%, 94% 100%, 0% 82%)",
              }}
            />
          </div>
        </div>
      </div>

      {/* FOREGROUND ACTION-MANGA PERIMETER BORDER & SELECTION IMPACT OVERLAY */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
      >
        {/* Crisp Manga Ink Panel Frame */}
        <div className="absolute inset-0 border-[8px] border-[#090a0d]" />

        {/* Dynamic Selection Impact Speed-Lines (shuchu-sen) bursting around perimeter */}
        <svg
          key={activeId}
          viewBox="0 0 1280 800"
          preserveAspectRatio="none"
          className="animate-manga-border-impact absolute inset-0 h-full w-full"
        >
          {/* Top-Left Action Spikes */}
          <polygon points="0,0 190,0 64,62" fill="#090a0d" />
          <polygon points="0,0 135,0 32,128" fill={spikeAccent} />
          <polygon points="0,95 95,126 0,164" fill="#090a0d" />

          {/* Top-Right Action Spikes */}
          <polygon points="1280,0 1070,0 1212,72" fill="#090a0d" />
          <polygon points="1280,0 1150,0 1246,144" fill={spikeAccent} />
          <polygon points="1280,108 1184,148 1280,180" fill="#090a0d" />

          {/* Bottom-Left Action Spikes */}
          <polygon points="0,800 210,800 66,734" fill="#090a0d" />
          <polygon points="0,800 130,800 28,672" fill={spikeAccent} />
          <polygon points="0,625 96,652 0,685" fill="#090a0d" />

          {/* Bottom-Right Action Spikes */}
          <polygon points="1280,800 1065,800 1208,730" fill="#090a0d" />
          <polygon points="1280,800 1155,800 1252,668" fill={spikeAccent} />
          <polygon points="1280,620 1185,650 1280,682" fill="#090a0d" />

          {/* Mid-Edge Manga Focus Needles */}
          <polygon points="440,0 475,0 456,36" fill={spikeAccent} />
          <polygon points="820,0 860,0 838,42" fill="#090a0d" />
          <polygon points="420,800 462,800 444,760" fill="#090a0d" />
          <polygon points="845,800 885,800 864,758" fill={spikeAccent} />
        </svg>

        {/* Corner Halftone Accent Vignettes that snap on selection */}
        <div
          key={`corners-${activeId}`}
          className="animate-manga-corner-snap absolute inset-0"
        >
          <div
            className="absolute left-0 top-0 h-36 w-36 opacity-55"
            style={{
              backgroundImage: "radial-gradient(circle, #00e08e 2px, transparent 2.2px)",
              backgroundSize: "8px 8px",
              maskImage: "radial-gradient(circle at 0% 0%, black 20%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(circle at 0% 0%, black 20%, transparent 72%)",
            }}
          />
          <div
            className="manga-halftone-ink absolute bottom-0 right-0 h-44 w-44 opacity-50"
            style={{
              maskImage: "radial-gradient(circle at 100% 100%, black 20%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(circle at 100% 100%, black 20%, transparent 72%)",
            }}
          />
        </div>
      </div>
    </>
  );
}
