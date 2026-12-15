"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Check, Mic, X } from "lucide-react";
import { HussAudioAnalyzer } from "@/lib/audio/hussAudioAnalyzer";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "@/lib/settings";

export default function SettingsPage() {
  const [micSensitivity, setMicSensitivity] = useState(DEFAULT_SETTINGS.micSensitivity);
  const [noiseFloor, setNoiseFloor] = useState(DEFAULT_SETTINGS.noiseFloor);
  const [showPoseOverlay, setShowPoseOverlay] = useState(DEFAULT_SETTINGS.showPoseOverlay);
  const [testingMic, setTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [showSavedToast, setShowSavedToast] = useState(false);

  const hydratedRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analyzerRef = useRef<HussAudioAnalyzer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const saved = loadSettings();
    setMicSensitivity(saved.micSensitivity);
    setNoiseFloor(saved.noiseFloor);
    setShowPoseOverlay(saved.showPoseOverlay);
    hydratedRef.current = true;

    return () => {
      stopMicTest();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveSettings({ micSensitivity, noiseFloor, showPoseOverlay });
  }, [micSensitivity, noiseFloor, showPoseOverlay]);

  const triggerSavedToast = () => {
    setShowSavedToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowSavedToast(false), 2200);
  };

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

  const micPct = Math.round(((micSensitivity - 10) / 90) * 100);
  const noisePct = Math.round(((Math.round(noiseFloor * 100) - 1) / 14) * 100);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="p5-menu-item-enter inline-flex -skew-x-12 items-center gap-2 border-2 border-[#f8f8fc] bg-[#090910] px-5 py-2.5 text-sm font-black uppercase tracking-wider text-[#f8f8fc] shadow-[5px_5px_0px_#1f2363] transition hover:bg-[#880015]"
        >
          <ArrowLeft className="h-4 w-4 skew-x-12" />
          <span className="skew-x-12">Main Menu</span>
        </Link>
        <div
          className="p5-wedge-enter bg-[#f8f8fc] px-7 py-2.5 text-[#090910] shadow-[6px_6px_0px_#880015]"
          style={{ clipPath: "polygon(6% 0, 100% 0, 94% 100%, 0 100%)" }}
        >
          <h1 className="text-2xl font-black italic uppercase tracking-tight sm:text-3xl">
            Set<span className="text-[#880015]">tings</span>
          </h1>
        </div>
      </header>

      <section className="p5-card flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-sm font-black uppercase tracking-wider text-white">
            <span className="inline-flex border-2 border-white bg-[#880015] p-1.5">
              <Mic className="h-4 w-4 text-white" />
            </span>
            Microphone Calibration
          </div>
          <button
            type="button"
            onClick={toggleMicTest}
            className={
              testingMic
                ? "p5-btn-primary px-3.5 py-1.5 text-xs font-black uppercase tracking-wider"
                : "p5-btn-secondary px-3.5 py-1.5 text-xs font-black uppercase tracking-wider"
            }
          >
            {testingMic ? "Stop Test" : "Test Your Mic"}
          </button>
        </div>

        <label className="flex flex-col gap-2.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
          <div className="flex items-center justify-between">
            <span>Mic Sensitivity</span>
            <span className="rounded-full border-2 border-white bg-[#090910] px-2.5 py-0.5 font-mono text-xs font-black text-white shadow-[2px_2px_0px_#1F2363]">
              {micSensitivity}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={micSensitivity}
            onChange={(e) => {
              setMicSensitivity(Number(e.target.value));
              triggerSavedToast();
            }}
            className="sakuga-slider"
            style={{
              background: `linear-gradient(to right, #880015 0%, #3c44a8 ${micPct}%, #121324 ${micPct}%)`,
            }}
          />
        </label>

        <label className="flex flex-col gap-2.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
          <div className="flex items-center justify-between">
            <span>Noise Gate</span>
            <span className="rounded-full border-2 border-white bg-[#090910] px-2.5 py-0.5 font-mono text-xs font-black text-white shadow-[2px_2px_0px_#1F2363]">
              {Math.round(noiseFloor * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={15}
            value={Math.round(noiseFloor * 100)}
            onChange={(e) => {
              setNoiseFloor(Number(e.target.value) / 100);
              triggerSavedToast();
            }}
            className="sakuga-slider"
            style={{
              background: `linear-gradient(to right, #880015 0%, #3c44a8 ${noisePct}%, #121324 ${noisePct}%)`,
            }}
          />
        </label>

        {testingMic && (
          <div className="flex flex-col gap-1.5 border border-white/20 bg-[#090910] p-3">
            <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-white bg-[#121324]">
              <div
                className="h-full bg-gradient-to-r from-[#1F2363] via-[#880015] to-amber-300 transition-all duration-75"
                style={{ width: `${Math.round(micLevel * 100)}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-zinc-300">
              LIVE INPUT: {Math.round(micLevel * 100)}%
            </span>
          </div>
        )}

        {micError && (
          <p className="border-l-4 border-[#880015] bg-[#880015]/20 px-3 py-2 text-xs font-bold text-rose-200">
            {micError}
          </p>
        )}
      </section>

      <section className="p5-card flex flex-col gap-4 p-6">
        <div className="flex items-center gap-2.5 text-sm font-black uppercase tracking-wider text-white">
          <span className="inline-flex border-2 border-white bg-[#1F2363] p-1.5">
            <Camera className="h-4 w-4 text-white" />
          </span>
          Computer Vision Tracking
        </div>
        <label className="flex cursor-pointer items-center justify-between border border-white/15 bg-[#090910] px-4 py-3 text-sm font-semibold text-zinc-200">
          <span>Show arm pose skeleton overlay</span>
          <input
            type="checkbox"
            checked={showPoseOverlay}
            onChange={(e) => {
              setShowPoseOverlay(e.target.checked);
              triggerSavedToast();
            }}
            className="h-5 w-5 accent-[#880015]"
          />
        </label>
      </section>

      {/* Sakuga Toast Notification (Image 3 style) */}
      {showSavedToast && (
        <div className="fixed bottom-6 right-6 z-50">
          <div className="sakuga-toast flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-extrabold">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#090910] bg-[#3c44a8] text-white">
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
            <span>Saved successfully!</span>
            <button
              type="button"
              onClick={() => setShowSavedToast(false)}
              className="ml-1 rounded p-0.5 text-zinc-600 hover:bg-zinc-200 hover:text-black"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
