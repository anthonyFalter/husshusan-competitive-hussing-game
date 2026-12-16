"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ComicArenaBackdrop } from "@/components/menu/ComicArenaBackdrop";
import {
  COMIC_MENU_ITEMS,
  ComicMenuStack,
  type MenuItemId,
} from "@/components/menu/ComicMenuStack";

export default function HomePage() {
  const router = useRouter();
  const [activeId, setActiveId] = useState<MenuItemId>("play");
  const [isMenuHovered, setIsMenuHovered] = useState(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActiveId((current) => {
          const idx = COMIC_MENU_ITEMS.findIndex((item) => item.id === current);
          const nextIdx =
            e.key === "ArrowDown"
              ? (idx + 1) % COMIC_MENU_ITEMS.length
              : (idx - 1 + COMIC_MENU_ITEMS.length) % COMIC_MENU_ITEMS.length;
          return COMIC_MENU_ITEMS[nextIdx].id;
        });
      } else if (e.key === "Enter") {
        const active = COMIC_MENU_ITEMS.find((item) => item.id === activeId);
        if (
          active &&
          document.activeElement?.tagName !== "A" &&
          document.activeElement?.tagName !== "BUTTON"
        ) {
          router.push(active.href);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeId, router]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  };

  return (
    <main
      onPointerMove={handlePointerMove}
      className="relative flex min-h-screen w-full items-center overflow-hidden px-6 py-12 sm:px-12 lg:px-16"
    >
      <ComicArenaBackdrop
        parallaxX={parallax.x}
        parallaxY={parallax.y}
        activeId={activeId}
        isMenuHovered={isMenuHovered}
      />

      <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col-reverse items-start justify-between gap-14 lg:flex-row lg:items-center lg:gap-8">
        {/* LEFT-CENTER: Fanned Razor-Wedge Comic Menu */}
        <div className="w-full max-w-lg lg:pl-4">
          <ComicMenuStack
            activeId={activeId}
            onSelect={setActiveId}
            onHoverChange={setIsMenuHovered}
          />
        </div>

        {/* RIGHT: Bold Modern Comic Cut-Out Title (No COMMAND SELECT, No Bottom Text) */}
        <section
          aria-label="HussHussan"
          className="relative flex w-full flex-col items-end lg:w-auto"
        >
          <div
            style={{ "--strip-rot": "-4deg" } as React.CSSProperties}
            className="animate-zine-strip border-[5px] border-[#090a0d] bg-[#090a0d] px-6 py-3 shadow-[10px_10px_0px_#00e08e]"
          >
            <h1 className="font-poster flex items-center text-6xl uppercase leading-none tracking-[0.04em] text-[#f5f5f5] sm:text-7xl xl:text-8xl">
              <span>HUSS</span>
              <span className="mx-1.5 inline-block rotate-3 bg-[#00e08e] px-2.5 py-0.5 text-[#090a0d]">
                H
              </span>
              <span>USSAN</span>
            </h1>
          </div>
        </section>
      </div>
    </main>
  );
}
