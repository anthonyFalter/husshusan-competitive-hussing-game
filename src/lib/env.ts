/**
 * Typed environment configuration separating browser-safe NEXT_PUBLIC_* vars
 * from server-only secrets.
 */

export const publicEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "HussHussan",
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  explicitSocketUrl: process.env.NEXT_PUBLIC_SOCKET_URL ?? "",
  socketUrl: process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3000",
  mediapipeWasmUrl:
    process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL ??
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm",
  poseModelUrl:
    process.env.NEXT_PUBLIC_POSE_MODEL_URL ??
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
  defaultRoundSeconds: Number(process.env.NEXT_PUBLIC_DEFAULT_ROUND_SECONDS ?? 20),
} as const;

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return {
    port: Number(process.env.PORT ?? 3000),
    hostname: process.env.HOSTNAME ?? "localhost",
    corsAllowedOrigin: process.env.CORS_ALLOWED_ORIGIN ?? "http://localhost:3000",
    roomTokenSecret: process.env.ROOM_TOKEN_SECRET ?? "",
    redisUrl: process.env.REDIS_URL,
    databaseUrl: process.env.DATABASE_URL,
  };
}
