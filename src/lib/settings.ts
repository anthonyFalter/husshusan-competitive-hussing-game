"use client";

import type { LeaderboardEntry, PlayerState } from "@/types/game";

export interface HussSettings {
  micSensitivity: number; // 10..100
  noiseFloor: number; // 0.01..0.15
  showPoseOverlay: boolean;
}

const SETTINGS_KEY = "husshussan:settings";
const STREAK_KEY = "husshussan:streak";
const NICKNAME_KEY = "husshussan:nickname";
const LEADERBOARD_KEY = "husshussan:leaderboard";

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

export function loadNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(NICKNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveNickname(nickname: string): void {
  if (typeof window === "undefined") return;
  const trimmed = nickname.trim().slice(0, 20);
  if (trimmed) {
    window.localStorage.setItem(NICKNAME_KEY, trimmed);
  }
}

export function loadLocalLeaderboard(): LeaderboardEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordLocalLeaderboard(
  players: PlayerState[],
  winnerId: string | null
): LeaderboardEntry[] {
  if (typeof window === "undefined") return [];
  const existingList = loadLocalLeaderboard();
  const map = new Map<string, LeaderboardEntry>();
  for (const entry of existingList) {
    map.set(entry.nickname.toLowerCase(), entry);
  }

  for (const player of players) {
    const key = player.nickname.toLowerCase();
    const prev = map.get(key);
    map.set(key, {
      nickname: player.nickname,
      peakHuss: Math.max(prev?.peakHuss ?? 0, player.peakHuss),
      bestStreak: Math.max(prev?.bestStreak ?? 0, player.streak),
      wins: (prev?.wins ?? 0) + (player.id === winnerId ? 1 : 0),
    });
  }

  const top = Array.from(map.values())
    .sort((a, b) => b.peakHuss - a.peakHuss || b.bestStreak - a.bestStreak)
    .slice(0, 8);

  try {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(top));
  } catch {
    // ignore storage quota errors
  }
  return top;
}
