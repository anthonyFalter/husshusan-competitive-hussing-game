import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import type {
  GameMode,
  HussTelemetryPayload,
  LeaderboardEntry,
  PlayerState,
  RoomState,
} from "./src/types/game";

// Load local env file when running via `tsx server.ts`
try {
  process.loadEnvFile?.(".env.local");
} catch {
  // .env.local is optional in production where env vars are injected
}

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = Number(process.env.PORT || 3000);
const rawCorsOrigin = process.env.CORS_ALLOWED_ORIGIN || "";
const allowedOrigins = rawCorsOrigin
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
const defaultRoundSeconds = Number(process.env.NEXT_PUBLIC_DEFAULT_ROUND_SECONDS || 20);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (allowedOrigins.includes("*")) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (dev) {
    try {
      const { hostname: reqHost } = new URL(origin);
      if (
        reqHost === "localhost" ||
        reqHost === "127.0.0.1" ||
        reqHost.startsWith("192.168.") ||
        reqHost.startsWith("10.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(reqHost)
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return allowedOrigins.length === 0;
}

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();

const rooms = new Map<string, RoomState>();
const roomTimers = new Map<string, NodeJS.Timeout>();
const roomBroadcastTimers = new Map<string, NodeJS.Timeout>();
const leaderboard = new Map<string, LeaderboardEntry>();

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getTopLeaderboard(): LeaderboardEntry[] {
  return Array.from(leaderboard.values())
    .sort((a, b) => b.peakHuss - a.peakHuss || b.bestStreak - a.bestStreak)
    .slice(0, 8);
}

function clearRoomTimer(code: string): void {
  const timer = roomTimers.get(code);
  if (timer) {
    clearInterval(timer);
    roomTimers.delete(code);
  }
}

function scheduleRoomBroadcast(io: Server, room: RoomState): void {
  if (roomBroadcastTimers.has(room.code)) return;

  const timer = setTimeout(() => {
    roomBroadcastTimers.delete(room.code);
    if (rooms.get(room.code) === room) {
      io.to(room.code).volatile.emit("room:state", room);
    }
  }, 16);
  roomBroadcastTimers.set(room.code, timer);
}

function finalizeMatch(io: Server, room: RoomState): void {
  clearRoomTimer(room.code);
  const broadcastTimer = roomBroadcastTimers.get(room.code);
  if (broadcastTimer) {
    clearTimeout(broadcastTimer);
    roomBroadcastTimers.delete(room.code);
  }
  room.status = "finished";

  if (room.players.length > 0) {
    const sorted = [...room.players].sort(
      (a, b) => b.totalScore - a.totalScore || b.peakHuss - a.peakHuss
    );
    const winner = sorted[0];
    room.winnerId = winner.id;

    for (const player of room.players) {
      if (player.id === winner.id) {
        player.streak += 1;
      } else {
        player.streak = 0;
      }

      const key = player.nickname.toLowerCase();
      const existing = leaderboard.get(key);
      leaderboard.set(key, {
        nickname: player.nickname,
        peakHuss: Math.max(existing?.peakHuss ?? 0, player.peakHuss),
        bestStreak: Math.max(existing?.bestStreak ?? 0, player.streak),
        wins: (existing?.wins ?? 0) + (player.id === winner.id ? 1 : 0),
      });
    }
  }

  io.to(room.code).emit("room:state", room);
  io.emit("leaderboard:update", getTopLeaderboard());
}

function startMatchLoop(io: Server, room: RoomState): void {
  clearRoomTimer(room.code);

  room.status = "countdown";
  room.countdownRemaining = 3;
  room.timeRemaining = room.roundSeconds;
  room.winnerId = null;

  for (const player of room.players) {
    player.hussMeter = 0;
    player.totalScore = 0;
    player.peakHuss = 0;
    player.audioIntensity = 0;
    player.motionIntensity = 0;
  }

  io.to(room.code).emit("room:state", room);

  const timer = setInterval(() => {
    const activeRoom = rooms.get(room.code);
    if (!activeRoom) {
      clearRoomTimer(room.code);
      return;
    }

    if (activeRoom.status === "countdown") {
      activeRoom.countdownRemaining -= 1;
      if (activeRoom.countdownRemaining <= 0) {
        activeRoom.status = "playing";
        activeRoom.countdownRemaining = 0;
      }
      io.to(activeRoom.code).emit("room:state", activeRoom);
      return;
    }

    if (activeRoom.status === "playing") {
      activeRoom.timeRemaining -= 1;
      if (activeRoom.timeRemaining <= 0) {
        activeRoom.timeRemaining = 0;
        finalizeMatch(io, activeRoom);
        return;
      }
      io.to(activeRoom.code).emit("room:state", activeRoom);
    }
  }, 1000);

  roomTimers.set(room.code, timer);
}

app.prepare().then(() => {
  const httpServer = createServer(handler);
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      methods: ["GET", "POST"],
    },
    pingInterval: 15_000,
    pingTimeout: 3_000,
  });

  io.on("connection", (socket) => {
    socket.emit("leaderboard:update", getTopLeaderboard());

    socket.on("leaderboard:get", () => {
      socket.emit("leaderboard:update", getTopLeaderboard());
    });

    socket.on(
      "room:create",
      (
        payload: { nickname: string; mode?: GameMode; streak?: number },
        callback?: (res: { ok: boolean; code?: string; error?: string }) => void
      ) => {
        const mode: GameMode = payload.mode ?? "1v1";
        if (mode === "2v2") {
          callback?.({ ok: false, error: "2v2 (Groupies) is coming in a future release." });
          return;
        }

        const code = generateRoomCode();
        const host: PlayerState = {
          id: socket.id,
          nickname: (payload.nickname || "Husser 1").trim().slice(0, 20),
          isHost: true,
          ready: false,
          hussMeter: 0,
          totalScore: 0,
          peakHuss: 0,
          audioIntensity: 0,
          motionIntensity: 0,
          streak: Math.max(0, Math.floor(payload.streak ?? 0)),
        };

        const room: RoomState = {
          code,
          mode,
          status: "lobby",
          roundSeconds: defaultRoundSeconds,
          countdownRemaining: 3,
          timeRemaining: defaultRoundSeconds,
          players: [host],
          winnerId: null,
        };

        rooms.set(code, room);
        socket.join(code);
        io.to(code).emit("room:state", room);
        console.log(`[room:create] ${code} by ${host.nickname} (${socket.id})`);
        callback?.({ ok: true, code });
      }
    );

    socket.on(
      "room:join",
      (
        payload: { code: string; nickname: string; streak?: number },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = payload.code.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          console.log(`[room:join] NOT FOUND: "${code}" | active rooms: [${Array.from(rooms.keys()).join(", ")}]`);
          callback?.({ ok: false, error: "Room not found. Check the code and try again." });
          return;
        }

        if (room.status !== "lobby" && !room.players.some((p) => p.id === socket.id)) {
          callback?.({ ok: false, error: "Match already in progress." });
          return;
        }

        const maxPlayers = room.mode === "1v1" ? 2 : 4;
        const alreadyInRoom = room.players.some((p) => p.id === socket.id);

        if (!alreadyInRoom) {
          if (room.players.length >= maxPlayers) {
            callback?.({ ok: false, error: "Room is full." });
            return;
          }

          room.players.push({
            id: socket.id,
            nickname: (payload.nickname || `Husser ${room.players.length + 1}`)
              .trim()
              .slice(0, 20),
            isHost: false,
            ready: false,
            hussMeter: 0,
            totalScore: 0,
            peakHuss: 0,
            audioIntensity: 0,
            motionIntensity: 0,
            streak: Math.max(0, Math.floor(payload.streak ?? 0)),
          });
        }

        socket.join(code);
        io.to(code).emit("room:state", room);
        callback?.({ ok: true });
      }
    );

    socket.on("room:get", (code: string) => {
      const cleaned = code.trim().toUpperCase();
      const room = rooms.get(cleaned);
      if (!room) {
        socket.emit("room:error", { message: `Room ${cleaned} does not exist.` });
        return;
      }
      socket.join(cleaned);
      socket.emit("room:state", room);
    });

    socket.on("player:ready", (payload: { code: string; ready: boolean }) => {
      const room = rooms.get(payload.code.trim().toUpperCase());
      if (!room || room.status !== "lobby") return;

      const player = room.players.find((p) => p.id === socket.id);
      if (player) {
        player.ready = payload.ready;
        io.to(room.code).emit("room:state", room);
      }
    });

    socket.on(
      "match:start",
      (
        payload: { code: string },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = rooms.get(payload.code.trim().toUpperCase());
        if (!room) {
          callback?.({ ok: false, error: "Room not found." });
          return;
        }

        const requester = room.players.find((p) => p.id === socket.id);
        if (!requester?.isHost) {
          callback?.({ ok: false, error: "Only the host can start the match." });
          return;
        }

        if (room.players.length < 2) {
          callback?.({ ok: false, error: "Need 2 players to start a 1v1 match." });
          return;
        }

        if (room.status !== "lobby") {
          callback?.({ ok: false, error: "Match already started." });
          return;
        }

        startMatchLoop(io, room);
        callback?.({ ok: true });
      }
    );

    socket.on("match:rematch", (payload: { code: string }) => {
      const room = rooms.get(payload.code.trim().toUpperCase());
      if (!room) return;

      clearRoomTimer(room.code);
      room.status = "lobby";
      room.countdownRemaining = 3;
      room.timeRemaining = room.roundSeconds;
      room.winnerId = null;

      for (const player of room.players) {
        player.ready = false;
        player.hussMeter = 0;
        player.totalScore = 0;
        player.peakHuss = 0;
        player.audioIntensity = 0;
        player.motionIntensity = 0;
      }

      io.to(room.code).emit("room:state", room);
    });

    socket.on("huss:telemetry", (payload: HussTelemetryPayload) => {
      const room = rooms.get(payload.code.trim().toUpperCase());
      if (!room || room.status !== "playing") return;

      const player = room.players.find((p) => p.id === socket.id);
      if (!player) return;

      player.hussMeter = Math.max(0, Math.min(100, payload.hussMeter));
      player.totalScore = Math.max(0, Math.round(payload.totalScore));
      player.peakHuss = Math.max(player.peakHuss, Math.round(player.hussMeter));
      player.audioIntensity = Math.max(0, Math.min(1, payload.audioIntensity));
      player.motionIntensity = Math.max(0, Math.min(1, payload.motionIntensity));

      scheduleRoomBroadcast(io, room);
    });

    socket.on("video:frame", (payload: { code: string; frame: string }) => {
      if (!payload?.code || typeof payload.frame !== "string") return;
      if (payload.frame.length > 65_000) return;
      const cleaned = payload.code.trim().toUpperCase();
      const room = rooms.get(cleaned);
      if (!room) return;
      if (!room.players.some((p) => p.id === socket.id)) return;

      socket.to(cleaned).volatile.emit("video:frame", {
        playerId: socket.id,
        frame: payload.frame,
      });
    });

    socket.on("disconnect", () => {
      for (const [code, room] of rooms.entries()) {
        const idx = room.players.findIndex((p) => p.id === socket.id);
        if (idx !== -1) {
          room.players.splice(idx, 1);
          if (room.players.length === 0) {
            clearRoomTimer(code);
            rooms.delete(code);
          } else {
            if (!room.players.some((p) => p.isHost)) {
              room.players[0].isHost = true;
            }
            if (room.status !== "lobby" && room.players.length < 2) {
              clearRoomTimer(code);
              room.status = "lobby";
              room.timeRemaining = room.roundSeconds;
            }
            io.to(code).emit("room:state", room);
          }
        }
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`> HussHussan ready on http://${hostname}:${port}`);
  });
});
