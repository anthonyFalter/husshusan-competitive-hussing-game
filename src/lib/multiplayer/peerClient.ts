"use client";

import Peer, { type DataConnection } from "peerjs";
import { publicEnv } from "@/lib/env";
import {
  loadLocalLeaderboard,
  loadLocalStreak,
  loadNickname,
  recordLocalLeaderboard,
} from "@/lib/settings";
import type {
  GameMode,
  HussTelemetryPayload,
  LeaderboardEntry,
  PlayerState,
  RoomState,
} from "@/types/game";

const ROOM_PREFIX = "husshussan-room-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

type EventHandler = (...args: any[]) => void;

type PeerMessage =
  | { type: "room:join"; payload: { code: string; nickname: string; streak?: number } }
  | { type: "room:join:ack"; ok: boolean; error?: string }
  | { type: "room:get"; code: string }
  | { type: "room:state"; room: RoomState }
  | { type: "room:error"; message: string }
  | { type: "player:ready"; payload: { code: string; ready: boolean } }
  | { type: "match:rematch" }
  | { type: "huss:telemetry"; payload: HussTelemetryPayload }
  | { type: "leaderboard:update"; entries: LeaderboardEntry[] };

function generateCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class PeerSocketClient {
  public id: string | undefined = undefined;
  public connected = false;

  private listeners = new Map<string, Set<EventHandler>>();
  private peer: Peer | null = null;
  private hostRoom: RoomState | null = null;
  private hostConns = new Map<string, DataConnection>();
  private hostTimer: ReturnType<typeof setInterval> | null = null;
  private guestConn: DataConnection | null = null;
  private lastRoomState: RoomState | null = null;
  private lastBroadcastMs = 0;

  on(event: string, handler: EventHandler): this {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return this;
  }

  off(event: string, handler?: EventHandler): this {
    if (!handler) {
      this.listeners.delete(event);
      return this;
    }
    this.listeners.get(event)?.delete(handler);
    return this;
  }

  private dispatch(event: string, ...args: any[]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      handler(...args);
    }
  }

  emit(event: string, ...args: any[]): this {
    switch (event) {
      case "leaderboard:get": {
        this.dispatch("leaderboard:update", loadLocalLeaderboard());
        break;
      }
      case "room:create": {
        const [payload, callback] = args as [
          { nickname: string; mode?: GameMode; streak?: number },
          ((res: { ok: boolean; code?: string; error?: string }) => void)?,
        ];
        void this.createRoom(payload, callback);
        break;
      }
      case "room:join": {
        const [payload, callback] = args as [
          { code: string; nickname: string; streak?: number },
          ((res: { ok: boolean; error?: string }) => void)?,
        ];
        void this.joinRoom(payload, callback);
        break;
      }
      case "room:get": {
        const [code] = args as [string];
        this.getRoom(code);
        break;
      }
      case "player:ready": {
        const [payload] = args as [{ code: string; ready: boolean }];
        this.handleReady(payload);
        break;
      }
      case "match:start": {
        const [payload, callback] = args as [
          { code: string },
          ((res: { ok: boolean; error?: string }) => void)?,
        ];
        this.handleStartMatch(payload, callback);
        break;
      }
      case "match:rematch": {
        this.handleRematch();
        break;
      }
      case "huss:telemetry": {
        const [payload] = args as [HussTelemetryPayload];
        this.handleTelemetry(payload);
        break;
      }
    }
    return this;
  }

  disconnect(): void {
    this.cleanupPeer();
  }

  private clearTimer(): void {
    if (this.hostTimer) {
      clearInterval(this.hostTimer);
      this.hostTimer = null;
    }
  }

  private cleanupPeer(): void {
    this.clearTimer();
    for (const conn of this.hostConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.hostConns.clear();
    if (this.guestConn) {
      try {
        this.guestConn.close();
      } catch {
        // ignore
      }
      this.guestConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.hostRoom = null;
    this.lastRoomState = null;
    this.id = undefined;
    this.connected = false;
  }

  private broadcastRoomState(): void {
    if (!this.hostRoom) return;
    const snapshot: RoomState = {
      ...this.hostRoom,
      players: this.hostRoom.players.map((p) => ({ ...p })),
    };
    this.lastRoomState = snapshot;
    this.dispatch("room:state", snapshot);
    for (const conn of this.hostConns.values()) {
      if (conn.open) {
        conn.send({ type: "room:state", room: snapshot } satisfies PeerMessage);
      }
    }
  }

  private async createRoom(
    payload: { nickname: string; mode?: GameMode; streak?: number },
    callback?: (res: { ok: boolean; code?: string; error?: string }) => void
  ): Promise<void> {
    const mode: GameMode = payload.mode ?? "1v1";
    if (mode === "2v2") {
      callback?.({ ok: false, error: "2v2 (Groupies) is coming in a future release." });
      return;
    }

    this.cleanupPeer();
    const code = generateCode();
    const peerId = `${ROOM_PREFIX}${code}`;

    const peer = new Peer(peerId, {
      config: { iceServers: ICE_SERVERS },
    });
    this.peer = peer;

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      this.cleanupPeer();
      callback?.({
        ok: false,
        error: "Could not reach peer signaling server. Please try again.",
      });
    }, 10000);

    peer.on("open", (id) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      this.id = id;
      this.connected = true;

      const host: PlayerState = {
        id,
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

      this.hostRoom = {
        code,
        mode,
        status: "lobby",
        roundSeconds: publicEnv.defaultRoundSeconds,
        countdownRemaining: 3,
        timeRemaining: publicEnv.defaultRoundSeconds,
        players: [host],
        winnerId: null,
      };

      peer.on("connection", (conn) => this.handleIncomingGuest(conn));
      this.dispatch("connect");
      this.broadcastRoomState();
      callback?.({ ok: true, code });
    });

    peer.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      this.cleanupPeer();
      callback?.({
        ok: false,
        error: err?.message || "Failed to create room.",
      });
    });
  }

  private handleIncomingGuest(conn: DataConnection): void {
    this.hostConns.set(conn.peer, conn);

    conn.on("data", (raw) => {
      const msg = raw as PeerMessage;
      if (!msg || !this.hostRoom) return;

      if (msg.type === "room:join") {
        if (
          this.hostRoom.status !== "lobby" &&
          !this.hostRoom.players.some((p) => p.id === conn.peer)
        ) {
          conn.send({
            type: "room:join:ack",
            ok: false,
            error: "Match already in progress.",
          } satisfies PeerMessage);
          return;
        }

        const maxPlayers = this.hostRoom.mode === "1v1" ? 2 : 4;
        const exists = this.hostRoom.players.some((p) => p.id === conn.peer);

        if (!exists) {
          if (this.hostRoom.players.length >= maxPlayers) {
            conn.send({
              type: "room:join:ack",
              ok: false,
              error: "Room is full.",
            } satisfies PeerMessage);
            return;
          }

          this.hostRoom.players.push({
            id: conn.peer,
            nickname: (msg.payload.nickname || `Husser ${this.hostRoom.players.length + 1}`)
              .trim()
              .slice(0, 20),
            isHost: false,
            ready: false,
            hussMeter: 0,
            totalScore: 0,
            peakHuss: 0,
            audioIntensity: 0,
            motionIntensity: 0,
            streak: Math.max(0, Math.floor(msg.payload.streak ?? 0)),
          });
        }

        conn.send({ type: "room:join:ack", ok: true } satisfies PeerMessage);
        this.broadcastRoomState();
        return;
      }

      if (msg.type === "room:get") {
        conn.send({ type: "room:state", room: this.hostRoom } satisfies PeerMessage);
        return;
      }

      if (msg.type === "player:ready") {
        if (this.hostRoom.status !== "lobby") return;
        const player = this.hostRoom.players.find((p) => p.id === conn.peer);
        if (player) {
          player.ready = msg.payload.ready;
          this.broadcastRoomState();
        }
        return;
      }

      if (msg.type === "match:rematch") {
        this.resetHostRoomToLobby();
        return;
      }

      if (msg.type === "huss:telemetry") {
        if (this.hostRoom.status !== "playing") return;
        const player = this.hostRoom.players.find((p) => p.id === conn.peer);
        if (!player) return;

        player.hussMeter = Math.max(0, Math.min(100, msg.payload.hussMeter));
        player.totalScore = Math.max(0, Math.round(msg.payload.totalScore));
        player.peakHuss = Math.max(player.peakHuss, Math.round(player.hussMeter));
        player.audioIntensity = Math.max(0, Math.min(1, msg.payload.audioIntensity));
        player.motionIntensity = Math.max(0, Math.min(1, msg.payload.motionIntensity));

        const now = Date.now();
        if (now - this.lastBroadcastMs >= 50) {
          this.lastBroadcastMs = now;
          this.broadcastRoomState();
        }
      }
    });

    conn.on("close", () => {
      this.hostConns.delete(conn.peer);
      if (!this.hostRoom) return;
      const idx = this.hostRoom.players.findIndex((p) => p.id === conn.peer);
      if (idx !== -1) {
        this.hostRoom.players.splice(idx, 1);
        if (this.hostRoom.status !== "lobby" && this.hostRoom.players.length < 2) {
          this.clearTimer();
          this.hostRoom.status = "lobby";
          this.hostRoom.timeRemaining = this.hostRoom.roundSeconds;
        }
        this.broadcastRoomState();
      }
    });
  }

  private async joinRoom(
    payload: { code: string; nickname: string; streak?: number },
    callback?: (res: { ok: boolean; error?: string }) => void
  ): Promise<void> {
    const cleaned = payload.code.trim().toUpperCase();
    if (!cleaned) {
      callback?.({ ok: false, error: "Enter a room code to join." });
      return;
    }

    // If this client is already the host of this room, just acknowledge
    if (this.hostRoom?.code === cleaned && this.connected) {
      this.broadcastRoomState();
      callback?.({ ok: true });
      return;
    }

    this.cleanupPeer();
    const peer = new Peer({
      config: { iceServers: ICE_SERVERS },
    });
    this.peer = peer;

    let settled = false;
    const finish = (res: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!res.ok) {
        this.cleanupPeer();
      }
      callback?.(res);
    };

    const timer = setTimeout(() => {
      finish({
        ok: false,
        error: "Room not found or host is offline. Check the code and try again.",
      });
    }, 10000);

    peer.on("open", (id) => {
      this.id = id;
      this.connected = true;

      const conn = peer.connect(`${ROOM_PREFIX}${cleaned}`, { reliable: true });
      this.guestConn = conn;

      conn.on("open", () => {
        conn.send({
          type: "room:join",
          payload: {
            code: cleaned,
            nickname: payload.nickname,
            streak: payload.streak,
          },
        } satisfies PeerMessage);
      });

      conn.on("data", (raw) => {
        const msg = raw as PeerMessage;
        if (!msg) return;

        if (msg.type === "room:join:ack") {
          if (msg.ok) {
            this.dispatch("connect");
            finish({ ok: true });
          } else {
            finish({ ok: false, error: msg.error ?? "Could not join room." });
          }
          return;
        }

        if (msg.type === "room:state") {
          this.lastRoomState = msg.room;
          this.dispatch("room:state", msg.room);
          return;
        }

        if (msg.type === "room:error") {
          this.dispatch("room:error", { message: msg.message });
          return;
        }

        if (msg.type === "leaderboard:update") {
          this.dispatch("leaderboard:update", msg.entries);
        }
      });

      conn.on("close", () => {
        if (settled) {
          this.dispatch("room:error", {
            message: "Host disconnected from the room.",
          });
        } else {
          finish({
            ok: false,
            error: "Room not found or host closed the connection.",
          });
        }
      });

      conn.on("error", () => {
        finish({
          ok: false,
          error: "Could not connect to room. Check the code and try again.",
        });
      });
    });

    peer.on("error", (err) => {
      const msg =
        err?.type === "peer-unavailable"
          ? "Room not found. Check the code and try again."
          : err?.message || "Connection failed.";
      finish({ ok: false, error: msg });
    });
  }

  private getRoom(code: string): void {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;

    if (this.hostRoom?.code === cleaned) {
      this.broadcastRoomState();
      return;
    }

    if (this.guestConn?.open && this.lastRoomState?.code === cleaned) {
      this.dispatch("room:state", this.lastRoomState);
      return;
    }

    if (this.guestConn?.open) {
      this.guestConn.send({ type: "room:get", code: cleaned } satisfies PeerMessage);
      return;
    }

    // Direct navigation to /room/[code] without going through /play
    void this.joinRoom(
      {
        code: cleaned,
        nickname: loadNickname() || "Challenger",
        streak: loadLocalStreak(),
      },
      (res) => {
        if (!res.ok) {
          this.dispatch("room:error", {
            message: res.error ?? `Room ${cleaned} does not exist.`,
          });
        }
      }
    );
  }

  private handleReady(payload: { code: string; ready: boolean }): void {
    if (this.hostRoom) {
      if (this.hostRoom.status !== "lobby") return;
      const host = this.hostRoom.players.find((p) => p.id === this.id);
      if (host) {
        host.ready = payload.ready;
        this.broadcastRoomState();
      }
      return;
    }

    if (this.guestConn?.open) {
      this.guestConn.send({ type: "player:ready", payload } satisfies PeerMessage);
    }
  }

  private handleStartMatch(
    payload: { code: string },
    callback?: (res: { ok: boolean; error?: string }) => void
  ): void {
    if (!this.hostRoom || this.hostRoom.code !== payload.code.trim().toUpperCase()) {
      callback?.({ ok: false, error: "Only the host can start the match." });
      return;
    }
    if (this.hostRoom.players.length < 2) {
      callback?.({ ok: false, error: "Need 2 players to start a 1v1 match." });
      return;
    }
    if (this.hostRoom.status !== "lobby") {
      callback?.({ ok: false, error: "Match already started." });
      return;
    }

    this.startHostMatchLoop();
    callback?.({ ok: true });
  }

  private startHostMatchLoop(): void {
    if (!this.hostRoom) return;
    this.clearTimer();

    this.hostRoom.status = "countdown";
    this.hostRoom.countdownRemaining = 3;
    this.hostRoom.timeRemaining = this.hostRoom.roundSeconds;
    this.hostRoom.winnerId = null;

    for (const player of this.hostRoom.players) {
      player.hussMeter = 0;
      player.totalScore = 0;
      player.peakHuss = 0;
      player.audioIntensity = 0;
      player.motionIntensity = 0;
    }

    this.broadcastRoomState();

    this.hostTimer = setInterval(() => {
      if (!this.hostRoom) {
        this.clearTimer();
        return;
      }

      if (this.hostRoom.status === "countdown") {
        this.hostRoom.countdownRemaining -= 1;
        if (this.hostRoom.countdownRemaining <= 0) {
          this.hostRoom.status = "playing";
          this.hostRoom.countdownRemaining = 0;
        }
        this.broadcastRoomState();
        return;
      }

      if (this.hostRoom.status === "playing") {
        this.hostRoom.timeRemaining -= 1;
        if (this.hostRoom.timeRemaining <= 0) {
          this.hostRoom.timeRemaining = 0;
          this.finalizeHostMatch();
          return;
        }
        this.broadcastRoomState();
      }
    }, 1000);
  }

  private finalizeHostMatch(): void {
    if (!this.hostRoom) return;
    this.clearTimer();
    this.hostRoom.status = "finished";

    if (this.hostRoom.players.length > 0) {
      const sorted = [...this.hostRoom.players].sort(
        (a, b) => b.totalScore - a.totalScore || b.peakHuss - a.peakHuss
      );
      const winner = sorted[0];
      this.hostRoom.winnerId = winner.id;

      for (const player of this.hostRoom.players) {
        if (player.id === winner.id) {
          player.streak += 1;
        } else {
          player.streak = 0;
        }
      }

      const leaderboard = recordLocalLeaderboard(this.hostRoom.players, winner.id);
      this.dispatch("leaderboard:update", leaderboard);
      for (const conn of this.hostConns.values()) {
        if (conn.open) {
          conn.send({ type: "leaderboard:update", entries: leaderboard } satisfies PeerMessage);
        }
      }
    }

    this.broadcastRoomState();
  }

  private handleRematch(): void {
    if (this.hostRoom) {
      this.resetHostRoomToLobby();
      return;
    }
    if (this.guestConn?.open) {
      this.guestConn.send({ type: "match:rematch" } satisfies PeerMessage);
    }
  }

  private resetHostRoomToLobby(): void {
    if (!this.hostRoom) return;
    this.clearTimer();
    this.hostRoom.status = "lobby";
    this.hostRoom.countdownRemaining = 3;
    this.hostRoom.timeRemaining = this.hostRoom.roundSeconds;
    this.hostRoom.winnerId = null;

    for (const player of this.hostRoom.players) {
      player.ready = false;
      player.hussMeter = 0;
      player.totalScore = 0;
      player.peakHuss = 0;
      player.audioIntensity = 0;
      player.motionIntensity = 0;
    }

    this.broadcastRoomState();
  }

  private handleTelemetry(payload: HussTelemetryPayload): void {
    if (this.hostRoom) {
      if (this.hostRoom.status !== "playing") return;
      const host = this.hostRoom.players.find((p) => p.id === this.id);
      if (!host) return;

      host.hussMeter = Math.max(0, Math.min(100, payload.hussMeter));
      host.totalScore = Math.max(0, Math.round(payload.totalScore));
      host.peakHuss = Math.max(host.peakHuss, Math.round(host.hussMeter));
      host.audioIntensity = Math.max(0, Math.min(1, payload.audioIntensity));
      host.motionIntensity = Math.max(0, Math.min(1, payload.motionIntensity));

      const now = Date.now();
      if (now - this.lastBroadcastMs >= 50) {
        this.lastBroadcastMs = now;
        this.broadcastRoomState();
      }
      return;
    }

    if (this.guestConn?.open) {
      this.guestConn.send({ type: "huss:telemetry", payload } satisfies PeerMessage);
    }
  }
}
