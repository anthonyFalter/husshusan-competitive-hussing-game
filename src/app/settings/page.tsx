"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Mic } from "lucide-react";

export default function SettingsPage() {
  const [micSensitivity, setMicSensitivity] = useState(65);
  const [showPoseOverlay, setShowPoseOverlay] = useState(true);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Main Menu
        </Link>
        <h1 className="text-sm font-bold uppercase tracking-widest text-zinc-300">
          Settings
        </h1>
      </div>

      <section className="flex flex-col gap-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
          <Mic className="h-4 w-4 text-orange-400" />
          Microphone Calibration
        </div>
        <label className="flex flex-col gap-2 text-xs text-zinc-400">
          <span>Mic Sensitivity ({micSensitivity}%)</span>
          <input
            type="range"
            min={10}
            max={100}
            value={micSensitivity}
            onChange={(e) => setMicSensitivity(Number(e.target.value))}
            className="accent-orange-500"
          />
        </label>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
          <Camera className="h-4 w-4 text-orange-400" />
          Computer Vision Tracking
        </div>
        <label className="flex items-center justify-between text-sm text-zinc-300">
          <span>Show arm pose skeleton overlay</span>
          <input
            type="checkbox"
            checked={showPoseOverlay}
            onChange={(e) => setShowPoseOverlay(e.target.checked)}
            className="h-4 w-4 accent-orange-500"
          />
        </label>
      </section>
    </main>
  );
}
