"use client";

import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { publicEnv } from "@/lib/env";

interface ArmSnapshot {
  leftWristY: number;
  rightWristY: number;
  leftElbowY: number;
  rightElbowY: number;
  timestampMs: number;
}

/**
 * Client-side Computer Vision tracker using MediaPipe PoseLandmarker to
 * measure traditional hussing arm movement velocity & intensity locally.
 */
export class HussPoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private previous: ArmSnapshot | null = null;
  private smoothedIntensity = 0;

  async init(): Promise<void> {
    if (this.landmarker) return;

    const vision = await FilesetResolver.forVisionTasks(publicEnv.mediapipeWasmUrl);
    try {
      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: publicEnv.poseModelUrl,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    } catch {
      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: publicEnv.poseModelUrl,
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    }
  }

  /**
   * Processes a video frame and returns normalized 0..1 arm motion intensity.
   */
  detectMotionIntensity(video: HTMLVideoElement, timestampMs: number): number {
    if (!this.landmarker || video.readyState < 2) return 0;

    let result;
    try {
      result = this.landmarker.detectForVideo(video, timestampMs);
    } catch {
      return this.smoothedIntensity;
    }
    const landmarks = result.landmarks?.[0];
    if (!landmarks || landmarks.length < 17) {
      this.smoothedIntensity *= 0.85;
      return this.smoothedIntensity;
    }

    // MediaPipe Pose indices: 13=left_elbow, 14=right_elbow, 15=left_wrist, 16=right_wrist
    const current: ArmSnapshot = {
      leftElbowY: landmarks[13].y,
      rightElbowY: landmarks[14].y,
      leftWristY: landmarks[15].y,
      rightWristY: landmarks[16].y,
      timestampMs,
    };

    if (this.previous) {
      const dt = Math.max(0.016, (current.timestampMs - this.previous.timestampMs) / 1000);
      const wristDelta =
        Math.abs(current.leftWristY - this.previous.leftWristY) +
        Math.abs(current.rightWristY - this.previous.rightWristY);
      const elbowDelta =
        Math.abs(current.leftElbowY - this.previous.leftElbowY) +
        Math.abs(current.rightElbowY - this.previous.rightElbowY);

      const velocity = (wristDelta * 0.7 + elbowDelta * 0.3) / dt;
      const instantIntensity = Math.min(1, velocity / 3.2);
      this.smoothedIntensity = this.smoothedIntensity * 0.65 + instantIntensity * 0.35;
    }

    this.previous = current;
    return this.smoothedIntensity;
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.previous = null;
    this.smoothedIntensity = 0;
  }
}
