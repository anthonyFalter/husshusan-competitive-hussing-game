"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Mic } from "lucide-react";
import { HussAudioAnalyzer } from "@/lib/audio/hussAudioAnalyzer";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "@/lib/settings";

export default function SettingsPage() {
  const [micSensitivity, setMicSensitivity] = useState(DEFAULT_SETTINGS.micSensitivity);
  const [noiseFloor, setNoiseFloor] = useState(DEFAULT_SETTINGS.noiseFloor);
  const [showPoseOverlay, setShowPoseOverlay] = useState(DEFAULT_SETTINGS.showPoseOverlay);
  const [testingMic, setTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const analyzerRef = useRef<HussAudioAnalyzer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const saved = loadSettings();
    setMicSensitivity(saved.micSensitivity);
    setNoiseFloor(saved.noiseFloor);
    setShowPoseOverlay(saved.showPoseOverlay);

    return () => {
      stopMicTest();
    };
  }, []);

  useEffect(() => {
    saveSettings({ micSensitivity, noiseFloor, showPoseOverlay });
  }, [micSensitivity, noiseFloor, showPoseOverlay]);

  const stopMicTest = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    analyzerRef.current?.stop();
    analyzerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setTestingMic(false);
    setMicLevel(0);
  };

  const toggleMicTest = async () => {
    if (testingMic) {
      stopMicTest();
      return;
    }

    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const gain = 1 + (micSensitivity / 100) * 2.5;
      const analyzer = new HussAudioAnalyzer({ noiseFloor, gain });
      await analyzer.attachStream(stream);

      streamRef.current = stream;
      analyzerRef.current = analyzer;
      setTestingMic(true);

      const loop = () => {
        if (!analyzerRef.current) return;
        setMicLevel(analyzerRef.current.sampleIntensity());
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicError("Microphone access denied. Please allow mic permissions in your browser.");
    }
  };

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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
            <Mic className="h-4 w-4 text-orange-400" />
            Microphone Calibration
          </div>
          <button
            type="button"
            onClick={toggleMicTest}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
          >
            {testingMic ? "Stop Test" : "Test Your Mic"}
          </button>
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

        <label className="flex flex-col gap-2 text-xs text-zinc-400">
          <span>Noise Gate ({Math.round(noiseFloor * 100)}%)</span>
          <input
            type="range"
            min={1}
            max={15}
            value={Math.round(noiseFloor * 100)}
            onChange={(e) => setNoiseFloor(Number(e.target.value) / 100)}
            className="accent-orange-500"
          />
        </label>

        {testingMic && (
          <div className="flex flex-col gap-1">
            <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-950">
              <div
                className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-75"
                style={{ width: `${Math.round(micLevel * 100)}%` }}
              />
            </div>
            <span className="text-[11px] text-zinc-400">
              Live Input: {Math.round(micLevel * 100)}%
            </span>
          </div>
        )}

        {micError && <p className="text-xs text-red-400">{micError}</p>}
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
