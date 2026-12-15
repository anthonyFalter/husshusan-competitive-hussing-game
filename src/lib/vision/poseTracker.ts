"use client";

import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { publicEnv } from "@/lib/env";

interface ArmSnapshot {
  leftForearmAngleDeg: number;
  rightForearmAngleDeg: number;
}

const TARGET_FOREARM_ANGLE_DEG = 45;
const FOREARM_ANGLE_TOLERANCE_DEG = 5;

/**
 * Client-side Computer Vision tracker using MediaPipe PoseLandmarker to
 * detect whether both forearms are held at a 45-degree angle locally.
 */
export class HussPoseTracker {
  private landmarker: PoseLandmarker | null = null;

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
   * Processes a video frame and returns 1 only when both forearms are at 45 degrees.
   */
  detectPoseIntensity(video: HTMLVideoElement, timestampMs: number): number {
    if (!this.landmarker || video.readyState < 2) return 0;

    let result;
    try {
      result = this.landmarker.detectForVideo(video, timestampMs);
    } catch {
      return 0;
    }
    const landmarks = result.landmarks?.[0];
    if (!landmarks || landmarks.length < 17) {
      return 0;
    }

    // MediaPipe Pose indices: 13=left_elbow, 14=right_elbow, 15=left_wrist, 16=right_wrist
    const leftJointsVisible =
      isLandmarkVisible(landmarks[13]) && isLandmarkVisible(landmarks[15]);
    const rightJointsVisible =
      isLandmarkVisible(landmarks[14]) && isLandmarkVisible(landmarks[16]);
    if (!leftJointsVisible || !rightJointsVisible) return 0;

    const current: ArmSnapshot = {
      leftForearmAngleDeg: getForearmAngleDeg(landmarks[13], landmarks[15]),
      rightForearmAngleDeg: getForearmAngleDeg(landmarks[14], landmarks[16]),
    };

    const leftAtTarget = isAtTargetAngle(current.leftForearmAngleDeg);
    const rightAtTarget = isAtTargetAngle(current.rightForearmAngleDeg);
    return leftAtTarget && rightAtTarget ? 1 : 0;
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
  }
}

function getForearmAngleDeg(
  elbow: { x: number; y: number },
  wrist: { x: number; y: number }
): number {
  const horizontalDelta = Math.abs(wrist.x - elbow.x);
  const verticalDelta = Math.abs(wrist.y - elbow.y);
  return (Math.atan2(verticalDelta, horizontalDelta) * 180) / Math.PI;
}

function isAtTargetAngle(angleDeg: number): boolean {
  return Math.abs(angleDeg - TARGET_FOREARM_ANGLE_DEG) <= FOREARM_ANGLE_TOLERANCE_DEG;
}

function isLandmarkVisible(landmark: { visibility?: number }): boolean {
  return landmark.visibility === undefined || landmark.visibility >= 0.5;
}
