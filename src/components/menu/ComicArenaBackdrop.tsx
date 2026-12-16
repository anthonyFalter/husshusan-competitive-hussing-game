"use client";

import type { MenuItemId } from "./ComicMenuStack";

interface ComicArenaBackdropProps {
  parallaxX: number;
  parallaxY: number;
  activeId: MenuItemId;
  isMenuHovered?: boolean;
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
    | "outline-white"
    | "outline-emerald";
  reverse?: boolean;
}

const RIGHT_PANEL_SQUARES: DriftingSquare[] = [
  { id: "r1", size: 142, left: "6%", duration: 15, delay: -2, variant: "solid-ink" },
  { id: "r2", size: 94, left: "24%", duration: 12, delay: -7, variant: "outline-ink", reverse: true },
  { id: "r3", size: 68, left: "42%", duration: 10, delay: -4, variant: "solid-emerald" },
  { id: "r4", size: 156, left: "60%", duration: 18, delay: -11, variant: "outline-ink" },
  { id: "r5", size: 80, left: "78%", duration: 11, delay: -3, variant: "solid-ink", reverse: true },
  { id: "r6", size: 52, left: "16%", duration: 9, delay: -6, variant: "solid-emerald", reverse: true },
  { id: "r7", size: 118, left: "34%", duration: 14, delay: -10, variant: "solid-ink" },
  { id: "r8", size: 86, left: "52%", duration: 13, delay: -1, variant: "outline-ink", reverse: true },
  { id: "r9", size: 56, left: "70%", duration: 9.5, delay: -8, variant: "solid-emerald" },
  { id: "r10", size: 130, left: "86%", duration: 16, delay: -5, variant: "solid-ink", reverse: true },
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

const VIGNETTE_COPY: Record<
  MenuItemId,
  { tag: string; headline: string; sub: string }
> = {
  play: {
    tag: "01 // ARENA",
    headline: "ENTER 1V1 ARENA",
    sub: "STEP IN & OUT-HUSS YOUR RIVAL",
  },
  settings: {
    tag: "02 // SETUP",
    headline: "MIC & CAM CALIBRATION",
    sub: "TUNE VOICE & POSE TRACKING",
  },
  credits: {
    tag: "03 // SQUAD",
    headline: "MEET THE CREATORS",
    sub: "THE TEAM BEHIND HUSSHUSSAN",
  },
};

function starPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(" ");
}

const ZEBRA_STAR_RADII = [96, 85, 74, 63, 52, 41, 30, 19, 9];
const ZEBRA_TILE_CENTERS: [number, number][] = [
  [0, 0],
  [120, 0],
  [0, 120],
  [120, 120],
  [60, 60],
];

function ZebraStarPatternTiles() {
  return (
    <>
      <rect width="120" height="120" fill="#090a0d" />
      {ZEBRA_TILE_CENTERS.map(([cx, cy], cIdx) =>
        ZEBRA_STAR_RADII.map((outerR, rIdx) => (
          <polygon
            key={`${cIdx}-${rIdx}`}
            points={starPoints(cx, cy, outerR, outerR * 0.44)}
            fill={rIdx % 2 === 0 ? "#f5f5f5" : "#090a0d"}
          />
        ))
      )}
    </>
  );
}

export function ComicArenaBackdrop({
  parallaxX,
  parallaxY,
  activeId,
  isMenuHovered = false,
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

        {/* Dynamic Selection Impact Speed-Lines (shuchu-sen) — slide in from out of frame on hover */}
        <svg
          key={activeId}
          viewBox="0 0 1280 800"
          preserveAspectRatio="none"
          className={`absolute inset-0 h-full w-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isMenuHovered
              ? "scale-[1.06] opacity-100"
              : "scale-[1.35] opacity-0"
          }`}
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
      </div>

      {/* Persona 5 Concentric-Star Torn-Frame Vignette (Paper-Cutout Animation from Out of Frame) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-10 overflow-hidden transition-opacity duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isMenuHovered ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* Top Bold Concentric-Star Zebra Torn Paper Frame */}
        <div
          className={`absolute inset-x-0 top-0 h-[138px] origin-top-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:h-[168px] ${
            isMenuHovered
              ? "translate-y-0 rotate-0"
              : "-translate-y-full -rotate-2"
          }`}
        >
          <svg
            viewBox="0 0 1440 124"
            preserveAspectRatio="xMidYMin slice"
            className="h-full w-full"
          >
            <defs>
              {/* Tightly Packed Overlapping Persona 5 Zebra Star-Burst Pattern */}
              <pattern
                id="p5-zebra-stars-top"
                width="120"
                height="120"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-10)"
              >
                <ZebraStarPatternTiles />
              </pattern>
              <clipPath id="p5-top-tear-clip">
                <path d="M 0,0 L 1440,0 L 1440,18 L 1360,26 L 1270,22 L 1185,38 L 1090,34 L 1005,52 L 915,46 L 820,64 L 725,58 L 635,76 L 540,70 L 445,88 L 350,82 L 255,100 L 160,94 L 70,112 L 0,108 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#p5-top-tear-clip)">
              <rect width="1440" height="124" fill="url(#p5-zebra-stars-top)" />
            </g>

            {/* Craggy organic white torn-paper edge */}
            <path
              d="M 0,102 L 70,106 L 160,88 L 255,94 L 350,76 L 445,82 L 540,64 L 635,70 L 725,52 L 820,58 L 915,40 L 1005,46 L 1090,28 L 1185,32 L 1270,16 L 1360,20 L 1440,12 L 1440,22 L 1360,30 L 1270,26 L 1185,42 L 1090,38 L 1005,56 L 915,50 L 820,68 L 725,62 L 635,80 L 540,74 L 445,92 L 350,86 L 255,104 L 160,98 L 70,116 L 0,112 Z"
              fill="#f5f5f5"
              stroke="#090a0d"
              strokeWidth="3.5"
              strokeLinejoin="miter"
            />

            {/* Floating torn white paper flecks */}
            <polygon
              points="410,96 462,86 478,92 430,102"
              fill="#f5f5f5"
              stroke="#090a0d"
              strokeWidth="2.5"
            />
            <polygon
              points="980,58 1020,48 1032,54 994,63"
              fill="#f5f5f5"
              stroke="#090a0d"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Bottom Bold Concentric-Star Zebra Torn Paper Frame */}
        <div
          className={`absolute inset-x-0 bottom-0 h-[138px] origin-bottom-right transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:h-[168px] ${
            isMenuHovered
              ? "translate-y-0 rotate-0"
              : "translate-y-full rotate-2"
          }`}
        >
          <svg
            viewBox="0 0 1440 124"
            preserveAspectRatio="xMidYMax slice"
            className="h-full w-full"
          >
            <defs>
              <pattern
                id="p5-zebra-stars-bottom"
                width="120"
                height="120"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(8)"
              >
                <ZebraStarPatternTiles />
              </pattern>
              <clipPath id="p5-bottom-tear-clip">
                <path d="M 0,104 L 85,96 L 175,100 L 265,84 L 360,88 L 455,70 L 550,76 L 645,58 L 740,64 L 835,46 L 930,52 L 1025,34 L 1120,40 L 1215,22 L 1320,26 L 1440,8 L 1440,124 L 0,124 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#p5-bottom-tear-clip)">
              <rect width="1440" height="124" fill="url(#p5-zebra-stars-bottom)" />
            </g>

            {/* Craggy organic white torn-paper edge */}
            <path
              d="M 0,98 L 85,90 L 175,94 L 265,78 L 360,82 L 455,64 L 550,70 L 645,52 L 740,58 L 835,40 L 930,46 L 1025,28 L 1120,34 L 1215,16 L 1320,20 L 1440,2 L 1440,12 L 1320,30 L 1215,26 L 1120,44 L 1025,38 L 930,56 L 835,50 L 740,68 L 645,62 L 550,80 L 455,74 L 360,92 L 265,88 L 175,104 L 85,100 L 0,108 Z"
              fill="#f5f5f5"
              stroke="#090a0d"
              strokeWidth="3.5"
              strokeLinejoin="miter"
            />

            {/* Floating torn white paper flecks */}
            <polygon
              points="495,52 548,42 564,48 516,58"
              fill="#f5f5f5"
              stroke="#090a0d"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Persona 5 Spiky Speech-Bubble Callout (Paper-Snap Entrance Above Bottom Tear) */}
        <div
          key={`vignette-text-${activeId}`}
          className={`animate-zine-shard absolute bottom-36 right-6 z-20 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:bottom-44 sm:right-12 ${
            isMenuHovered
              ? "translate-x-0 translate-y-0 rotate-0"
              : "translate-x-12 translate-y-8 rotate-3"
          }`}
        >
          <div className="relative flex items-center">
            <svg
              viewBox="0 0 68 58"
              className="-mr-3 h-16 w-20 shrink-0 drop-shadow-[3px_3px_0px_#090a0d]"
              aria-hidden="true"
            >
              <polygon
                points="68,6 28,22 44,30 4,34 36,44 26,56 68,50"
                fill="#090a0d"
                stroke="#f5f5f5"
                strokeWidth="4"
                strokeLinejoin="miter"
              />
            </svg>
            <div className="-rotate-1 border-[4px] border-[#f5f5f5] bg-[#090a0d] px-6 py-2.5 shadow-[8px_8px_0px_#00e08e] outline outline-[3px] outline-[#090a0d]">
              <div className="flex items-center gap-2.5">
                <span className="font-punch bg-[#00e08e] px-2 py-0.5 text-xs uppercase tracking-[0.12em] text-[#090a0d]">
                  {VIGNETTE_COPY[activeId].tag}
                </span>
                <p className="font-poster text-3xl uppercase leading-none tracking-[0.06em] text-[#f5f5f5] sm:text-4xl">
                  {VIGNETTE_COPY[activeId].headline}
                </p>
              </div>
              <p className="font-punch mt-1 text-xs uppercase tracking-[0.1em] text-[#00e08e]">
                {VIGNETTE_COPY[activeId].sub}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
