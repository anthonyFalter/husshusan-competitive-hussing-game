import type { HussAuraTier } from "@/types/game";

export interface HussInputSample {
  audioIntensity: number; // 0..1 (microphone loudness & cadence)
  motionIntensity: number; // 0..1 (CV arm pumping velocity & cadence)
}

/**
 * Computes combined huss output with a synergy rule so players must combine
 * both vocal loudness and arm movements to reach maximum Huss Meter.
 */
export function computeCombinedHussRate(sample: HussInputSample): number {
  const audio = clamp01(sample.audioIntensity);
  const motion = clamp01(sample.motionIntensity);

  // Weighted base + synergy multiplier rewarding simultaneous sound & arm motion
  const weightedBase = audio * 0.5 + motion * 0.5;
  const synergyBonus = Math.sqrt(audio * motion);

  return clamp01(weightedBase * 0.55 + synergyBonus * 0.45);
}

/**
 * Updates the 0-100 Huss Meter with smooth rise and gentle decay.
 */
export function nextHussMeterValue(
  currentMeter: number,
  combinedRate: number,
  deltaSeconds: number
): number {
  const gainPerSec = 55;
  const decayPerSec = 22;

  const delta =
    combinedRate > 0.12
      ? combinedRate * gainPerSec * deltaSeconds
      : -decayPerSec * deltaSeconds;

  return Math.max(0, Math.min(100, currentMeter + delta));
}

export function getHussAuraTier(meter: number): HussAuraTier {
  if (meter >= 86) return "max-huss";
  if (meter >= 61) return "blazing";
  if (meter >= 31) return "heating";
  return "warmup";
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
