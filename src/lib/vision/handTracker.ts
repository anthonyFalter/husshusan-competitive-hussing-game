"use client";

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { publicEnv } from "@/lib/env";

interface HandMotionState {
  direction: -1 | 0 | 1;
  extremeY: number;
  lastTimestampMs: number;
  lastReversalMs: number;
}

const MIN_VERTICAL_TRAVEL = 0.045;
const MAX_TRACKING_GAP_MS = 850;
const REVERSAL_WINDOW_MS = 1200;
const MAX_REVERSAL_AGE_MS = 700;
const MIN_REVERSAL_INTERVAL_MS = 120;
const MIN_HAND_CONFIDENCE = 0.5;
const DETECTION_INTERVAL_MS = 100;

export class HussHandTracker {
  private landmarker: HandLandmarker | null = null;
  private readonly motionByHand = new Map<string, HandMotionState>();
  private readonly reversalTimes: number[] = [];
  private lastDetectionAtMs = Number.NEGATIVE_INFINITY;
  private lastIntensity = 0;

  async init(): Promise<void> {
    if (this.landmarker) return;

    const vision = await FilesetResolver.forVisionTasks(publicEnv.mediapipeWasmUrl);
    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: publicEnv.handModelUrl,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: MIN_HAND_CONFIDENCE,
        minHandPresenceConfidence: MIN_HAND_CONFIDENCE,
        minTrackingConfidence: MIN_HAND_CONFIDENCE,
      });
    } catch {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: publicEnv.handModelUrl,
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: MIN_HAND_CONFIDENCE,
        minHandPresenceConfidence: MIN_HAND_CONFIDENCE,
        minTrackingConfidence: MIN_HAND_CONFIDENCE,
      });
    }
  }

  detectIntensity(video: HTMLVideoElement, timestampMs: number): number {
    if (!this.landmarker || video.readyState < 2) return 0;
    if (timestampMs - this.lastDetectionAtMs < DETECTION_INTERVAL_MS) {
      return this.lastIntensity;
    }
    this.lastDetectionAtMs = timestampMs;

    const result = this.landmarker.detectForVideo(video, timestampMs);

    for (let index = 0; index < result.landmarks.length; index += 1) {
      const landmarks = result.landmarks[index];
      if (!landmarks || landmarks.length < 10) continue;

      const handedness = result.handedness[index]?.[0];
      if (handedness && handedness.score < MIN_HAND_CONFIDENCE) continue;

      const handId = handedness?.categoryName || `hand-${index}`;
      const palmY = (landmarks[0].y + landmarks[9].y) / 2;
      this.updateHandMotion(handId, palmY, timestampMs);
    }

    this.lastIntensity = this.getIntensity(timestampMs);
    return this.lastIntensity;
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.motionByHand.clear();
    this.reversalTimes.length = 0;
    this.lastDetectionAtMs = Number.NEGATIVE_INFINITY;
    this.lastIntensity = 0;
  }

  private updateHandMotion(handId: string, y: number, timestampMs: number): void {
    let state = this.motionByHand.get(handId);
    if (!state || timestampMs - state.lastTimestampMs > MAX_TRACKING_GAP_MS) {
      state = {
        direction: 0,
        extremeY: y,
        lastTimestampMs: timestampMs,
        lastReversalMs: 0,
      };
      this.motionByHand.set(handId, state);
      return;
    }

    state.lastTimestampMs = timestampMs;

    if (state.direction === 0) {
      const travel = y - state.extremeY;
      if (Math.abs(travel) >= MIN_VERTICAL_TRAVEL) {
        state.direction = travel > 0 ? 1 : -1;
        state.extremeY = y;
      }
    } else if (state.direction > 0) {
      if (y > state.extremeY) {
        state.extremeY = y;
      } else if (state.extremeY - y >= MIN_VERTICAL_TRAVEL) {
        this.recordReversal(state, y, timestampMs, -1);
      }
    } else if (y < state.extremeY) {
      state.extremeY = y;
    } else if (y - state.extremeY >= MIN_VERTICAL_TRAVEL) {
      this.recordReversal(state, y, timestampMs, 1);
    }
  }

  private recordReversal(
    state: HandMotionState,
    y: number,
    timestampMs: number,
    nextDirection: -1 | 1
  ): void {
    if (
      state.lastReversalMs === 0 ||
      timestampMs - state.lastReversalMs >= MIN_REVERSAL_INTERVAL_MS
    ) {
      state.lastReversalMs = timestampMs;
      this.reversalTimes.push(timestampMs);
    }
    state.direction = nextDirection;
    state.extremeY = y;
  }

  private getIntensity(timestampMs: number): number {
    while (
      this.reversalTimes.length > 0 &&
      timestampMs - this.reversalTimes[0] > REVERSAL_WINDOW_MS
    ) {
      this.reversalTimes.shift();
    }

    if (
      this.reversalTimes.length < 2 ||
      timestampMs - this.reversalTimes[this.reversalTimes.length - 1] >
        MAX_REVERSAL_AGE_MS
    ) {
      return 0;
    }

    return Math.min(1, this.reversalTimes.length / 4);
  }
}
