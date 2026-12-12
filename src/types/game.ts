export type GameMode = "1v1" | "2v2";

export type RoomStatus = "lobby" | "countdown" | "playing" | "finished";

export type HussAuraTier = "warmup" | "heating" | "blazing" | "max-huss";

export interface PlayerState {
  id: string;
  nickname: string;
  isHost: boolean;
  ready: boolean;
  hussMeter: number; // 0 - 100
  totalScore: number;
  peakHuss: number;
  audioIntensity: number; // 0 - 1
  motionIntensity: number; // 0 - 1
  streak: number;
}

export interface RoomState {
  code: string;
  mode: GameMode;
  status: RoomStatus;
  roundSeconds: number;
  countdownRemaining: number;
  timeRemaining: number;
  players: PlayerState[];
  winnerId: string | null;
}

export interface LeaderboardEntry {
  nickname: string;
  peakHuss: number;
  bestStreak: number;
  wins: number;
}

export interface HussTelemetryPayload {
  code: string;
  hussMeter: number;
  totalScore: number;
  audioIntensity: number;
  motionIntensity: number;
}
