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
const corsOrigin = process.env.CORS_ALLOWED_ORIGIN || `http://${hostname}:${port}`;
const defaultRoundSeconds = Number(process.env.NEXT_PUBLIC_DEFAULT_ROUND_SECONDS || 20);

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();

const rooms = new Map<string, RoomState>();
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

app.prepare().then(() => {
  const httpServer = createServer(handler);
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    socket.emit("leaderboard:update", getTopLeaderboard());

    socket.on(
      "room:create",
      (
        payload: { nickname: string; mode?: GameMode },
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
          streak: 0,
        };

        const room: RoomState = {
          code,
          mode,
          status: "lobby",
          roundSeconds: defaultRoundSeconds,
          timeRemaining: defaultRoundSeconds,
          players: [host],
          winnerId: null,
        };

        rooms.set(code, room);
        socket.join(code);
        io.to(code).emit("room:state", room);
        callback?.({ ok: true, code });
      }
    );

    socket.on(
      "room:join",
      (
        payload: { code: string; nickname: string },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const code = payload.code.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          callback?.({ ok: false, error: "Room not found. Check the code and try again." });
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
            streak: 0,
          });
        }

        socket.join(code);
        io.to(code).emit("room:state", room);
        callback?.({ ok: true });
      }
    );

    socket.on("room:get", (code: string) => {
      const room = rooms.get(code.trim().toUpperCase());
      if (room) {
        socket.emit("room:state", room);
      }
    });

    socket.on("player:ready", (payload: { code: string; ready: boolean }) => {
      const room = rooms.get(payload.code.trim().toUpperCase());
      if (!room) return;

      const player = room.players.find((p) => p.id === socket.id);
      if (player) {
        player.ready = payload.ready;
        io.to(room.code).emit("room:state", room);
      }
    });

    socket.on("huss:telemetry", (payload: HussTelemetryPayload) => {
      const room = rooms.get(payload.code.trim().toUpperCase());
      if (!room) return;

      const player = room.players.find((p) => p.id === socket.id);
      if (!player) return;

      player.hussMeter = Math.max(0, Math.min(100, payload.hussMeter));
      player.totalScore = Math.max(0, Math.round(payload.totalScore));
      player.peakHuss = Math.max(player.peakHuss, Math.round(player.hussMeter));
      player.audioIntensity = payload.audioIntensity;
      player.motionIntensity = payload.motionIntensity;

      io.to(room.code).emit("room:state", room);
    });

    socket.on("disconnect", () => {
      for (const [code, room] of rooms.entries()) {
        const idx = room.players.findIndex((p) => p.id === socket.id);
        if (idx !== -1) {
          room.players.splice(idx, 1);
          if (room.players.length === 0) {
            rooms.delete(code);
          } else {
            if (!room.players.some((p) => p.isHost)) {
              room.players[0].isHost = true;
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
