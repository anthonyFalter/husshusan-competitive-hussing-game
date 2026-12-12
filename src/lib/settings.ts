"use client";

export interface HussSettings {
  micSensitivity: number; // 10..100
  noiseFloor: number; // 0.01..0.15
  showPoseOverlay: boolean;
}

const SETTINGS_KEY = "husshussan:settings";
const STREAK_KEY = "husshussan:streak";

export const DEFAULT_SETTINGS: HussSettings = {
  micSensitivity: 65,
  noiseFloor: 0.04,
  showPoseOverlay: true,
};

export function loadSettings(): HussSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: HussSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadLocalStreak(): number {
  if (typeof window === "undefined") return 0;
  try {
    const val = Number(window.localStorage.getItem(STREAK_KEY) ?? 0);
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveLocalStreak(streak: number): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STREAK_KEY, String(Math.max(0, Math.floor(streak))));
}
