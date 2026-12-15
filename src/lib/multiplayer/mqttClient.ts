"use client";

import mqtt, { type MqttClient } from "mqtt";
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

const BROKER_URLS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
];

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

type EventHandler = (...args: any[]) => void;

type GuestToHostMessage =
  | {
      fromId: string;
      type: "room:join";
      payload: { code: string; nickname: string; streak?: number };
    }
  | { fromId: string; type: "room:get" }
  | { fromId: string; type: "room:leave" }
  | { fromId: string; type: "player:ready"; payload: { code: string; ready: boolean } }
  | { fromId: string; type: "match:rematch" }
  | { fromId: string; type: "huss:telemetry"; payload: HussTelemetryPayload }
  | { fromId: string; type: "video:frame"; payload: { code: string; frame: string } };

type HostToGuestMessage =
  | { type: "room:join:ack"; ok: boolean; error?: string }
  | { type: "room:state"; room: RoomState }
  | { type: "room:error"; message: string }
  | { type: "leaderboard:update"; entries: LeaderboardEntry[] }
  | { type: "video:frame"; playerId: string; frame: string };

function generateCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function generateClientId(): string {
  return `huss-${Math.random().toString(36).slice(2, 10)}`;
}

function topicBase(code: string): string {
  return `husshussan/v1/room/${code}`;
}

export class MqttSocketClient {
  public id: string | undefined = undefined;
  public connected = false;

  private clientId = generateClientId();
  private client: MqttClient | null = null;
  private connectPromise: Promise<MqttClient> | null = null;
  private listeners = new Map<string, Set<EventHandler>>();

  private hostRoom: RoomState | null = null;
  private hostTimer: ReturnType<typeof setInterval> | null = null;
  private guestRoomCode: string | null = null;
  private lastRoomState: RoomState | null = null;
  private lastBroadcastMs = 0;
  private broadcastTimeout: ReturnType<typeof setTimeout> | null = null;
  private pendingJoinAck: ((res: { ok: boolean; error?: string }) => void) | null = null;

  constructor() {
    this.id = this.clientId;
  }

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
      case "video:frame": {
        const [payload] = args as [{ code: string; frame: string }];
        this.handleVideoFrame(payload);
        break;
      }
    }
    return this;
  }

  disconnect(): void {
    this.clearTimer();
    if (this.client && this.guestRoomCode) {
      this.publishToHost(this.guestRoomCode, {
        fromId: this.clientId,
        type: "room:leave",
      });
    }
    if (this.client && this.hostRoom) {
      this.client.publish(
        `${topicBase(this.hostRoom.code)}/state`,
        JSON.stringify({
          type: "room:error",
          message: "Host disconnected from the room.",
        } satisfies HostToGuestMessage)
      );
    }
    this.client?.end(true);
    this.client = null;
    this.connectPromise = null;
    this.hostRoom = null;
    this.guestRoomCode = null;
    this.lastRoomState = null;
    this.connected = false;
  }

  private async ensureConnected(brokerIndex = 0): Promise<MqttClient> {
    if (this.client?.connected) return this.client;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = new Promise<MqttClient>((resolve, reject) => {
      const url = BROKER_URLS[brokerIndex] ?? BROKER_URLS[0];
      const client = mqtt.connect(url, {
        clientId: this.clientId,
        clean: true,
        connectTimeout: 5000,
        reconnectPeriod: 2000,
      });

      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        client.end(true);
        this.connectPromise = null;
        if (brokerIndex + 1 < BROKER_URLS.length) {
          this.ensureConnected(brokerIndex + 1).then(resolve, reject);
        } else {
          reject(new Error("Could not connect to multiplayer relay."));
        }
      }, 5500);

      client.on("connect", () => {
        this.client = client;
        this.id = this.clientId;
        this.connected = true;
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.dispatch("connect");
          resolve(client);
        }
      });

      client.on("message", (topic, payloadBuf) => {
        this.handleIncomingMessage(topic, payloadBuf.toString());
      });

      client.on("error", () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          client.end(true);
          this.connectPromise = null;
          if (brokerIndex + 1 < BROKER_URLS.length) {
            this.ensureConnected(brokerIndex + 1).then(resolve, reject);
          } else {
            reject(new Error("Could not connect to multiplayer relay."));
          }
        }
      });
    });

    return this.connectPromise;
  }

  private handleIncomingMessage(topic: string, raw: string): void {
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }

    // Host handling guest messages
    if (this.hostRoom && topic === `${topicBase(this.hostRoom.code)}/to-host`) {
      const msg = parsed as GuestToHostMessage;
      if (!msg || msg.fromId === this.clientId) return;
      this.handleGuestMessage(msg);
      return;
    }

    // Guest handling ack
    if (
      this.guestRoomCode &&
      topic === `${topicBase(this.guestRoomCode)}/ack/${this.clientId}`
    ) {
      const msg = parsed as HostToGuestMessage;
      if (msg.type === "room:join:ack" && this.pendingJoinAck) {
        const cb = this.pendingJoinAck;
        this.pendingJoinAck = null;
        cb({ ok: msg.ok, error: msg.error });
      }
      return;
    }

    // Guest handling room state / errors / leaderboard
    if (this.guestRoomCode && topic === `${topicBase(this.guestRoomCode)}/state`) {
      const msg = parsed as HostToGuestMessage;
      if (msg.type === "room:state") {
        this.lastRoomState = msg.room;
        this.dispatch("room:state", msg.room);
      } else if (msg.type === "room:error") {
        this.dispatch("room:error", { message: msg.message });
      } else if (msg.type === "leaderboard:update") {
        this.dispatch("leaderboard:update", msg.entries);
      } else if (msg.type === "video:frame") {
        if (msg.playerId !== this.clientId) {
          this.dispatch("video:frame", {
            playerId: msg.playerId,
            frame: msg.frame,
          });
        }
      }
    }
  }

  private handleGuestMessage(msg: GuestToHostMessage): void {
    if (!this.hostRoom) return;

    if (msg.type === "room:join") {
      if (
        this.hostRoom.status !== "lobby" &&
        !this.hostRoom.players.some((p) => p.id === msg.fromId)
      ) {
        this.publishAck(this.hostRoom.code, msg.fromId, {
          type: "room:join:ack",
          ok: false,
          error: "Match already in progress.",
        });
        return;
      }

      const maxPlayers = this.hostRoom.mode === "1v1" ? 2 : 4;
      const exists = this.hostRoom.players.some((p) => p.id === msg.fromId);

      if (!exists) {
        if (this.hostRoom.players.length >= maxPlayers) {
          this.publishAck(this.hostRoom.code, msg.fromId, {
            type: "room:join:ack",
            ok: false,
            error: "Room is full.",
          });
          return;
        }

        this.hostRoom.players.push({
          id: msg.fromId,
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

      this.publishAck(this.hostRoom.code, msg.fromId, {
        type: "room:join:ack",
        ok: true,
      });
      this.broadcastRoomState();
      return;
    }

    if (msg.type === "room:get") {
      this.broadcastRoomState();
      return;
    }

    if (msg.type === "room:leave") {
      const idx = this.hostRoom.players.findIndex((p) => p.id === msg.fromId);
      if (idx !== -1) {
        this.hostRoom.players.splice(idx, 1);
        if (this.hostRoom.status !== "lobby" && this.hostRoom.players.length < 2) {
          this.clearTimer();
          this.hostRoom.status = "lobby";
          this.hostRoom.timeRemaining = this.hostRoom.roundSeconds;
        }
        this.broadcastRoomState();
      }
      return;
    }

    if (msg.type === "player:ready") {
      if (this.hostRoom.status !== "lobby") return;
      const player = this.hostRoom.players.find((p) => p.id === msg.fromId);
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
      const player = this.hostRoom.players.find((p) => p.id === msg.fromId);
      if (!player) return;

      player.hussMeter = Math.max(0, Math.min(100, msg.payload.hussMeter));
      player.totalScore = Math.max(0, Math.round(msg.payload.totalScore));
      player.peakHuss = Math.max(player.peakHuss, Math.round(player.hussMeter));
      player.audioIntensity = Math.max(0, Math.min(1, msg.payload.audioIntensity));
      player.motionIntensity = Math.max(0, Math.min(1, msg.payload.motionIntensity));

      this.scheduleBroadcast();
      return;
    }

    if (msg.type === "video:frame") {
      if (typeof msg.payload?.frame !== "string" || msg.payload.frame.length > 65_000) {
        return;
      }
      if (!this.hostRoom.players.some((p) => p.id === msg.fromId)) return;

      this.dispatch("video:frame", {
        playerId: msg.fromId,
        frame: msg.payload.frame,
      });
      this.client?.publish(
        `${topicBase(this.hostRoom.code)}/state`,
        JSON.stringify({
          type: "video:frame",
          playerId: msg.fromId,
          frame: msg.payload.frame,
        } satisfies HostToGuestMessage),
        { qos: 0 }
      );
    }
  }

  private publishAck(code: string, guestId: string, msg: HostToGuestMessage): void {
    this.client?.publish(
      `${topicBase(code)}/ack/${guestId}`,
      JSON.stringify(msg),
      { qos: 1 }
    );
  }

  private publishToHost(code: string, msg: GuestToHostMessage): void {
    this.client?.publish(`${topicBase(code)}/to-host`, JSON.stringify(msg), {
      qos: 0,
    });
  }

  private scheduleBroadcast(): void {
    const now = Date.now();
    const elapsed = now - this.lastBroadcastMs;
    if (elapsed >= 50) {
      if (this.broadcastTimeout) {
        clearTimeout(this.broadcastTimeout);
        this.broadcastTimeout = null;
      }
      this.lastBroadcastMs = now;
      this.broadcastRoomState();
      return;
    }

    if (!this.broadcastTimeout) {
      this.broadcastTimeout = setTimeout(() => {
        this.broadcastTimeout = null;
        this.lastBroadcastMs = Date.now();
        this.broadcastRoomState();
      }, 50 - elapsed);
    }
  }

  private broadcastRoomState(): void {
    if (!this.hostRoom) return;
    const snapshot: RoomState = {
      ...this.hostRoom,
      players: this.hostRoom.players.map((p) => ({ ...p })),
    };
    this.lastRoomState = snapshot;
    this.dispatch("room:state", snapshot);
    this.client?.publish(
      `${topicBase(this.hostRoom.code)}/state`,
      JSON.stringify({ type: "room:state", room: snapshot } satisfies HostToGuestMessage),
      { qos: snapshot.status === "playing" ? 0 : 1 }
    );
  }

  private clearTimer(): void {
    if (this.hostTimer) {
      clearInterval(this.hostTimer);
      this.hostTimer = null;
    }
  }

  private resetRoomState(): void {
    this.clearTimer();
    if (this.broadcastTimeout) {
      clearTimeout(this.broadcastTimeout);
      this.broadcastTimeout = null;
    }
    if (this.client && this.hostRoom) {
      this.client.unsubscribe(`${topicBase(this.hostRoom.code)}/to-host`);
    }
    if (this.client && this.guestRoomCode) {
      this.client.unsubscribe(`${topicBase(this.guestRoomCode)}/state`);
      this.client.unsubscribe(`${topicBase(this.guestRoomCode)}/ack/${this.clientId}`);
    }
    this.hostRoom = null;
    this.guestRoomCode = null;
    this.lastRoomState = null;
    this.pendingJoinAck = null;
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

    this.resetRoomState();

    try {
      const client = await this.ensureConnected();
      const code = generateCode();

      await new Promise<void>((resolve, reject) => {
        client.subscribe(`${topicBase(code)}/to-host`, { qos: 1 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const host: PlayerState = {
        id: this.clientId,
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

      this.broadcastRoomState();
      callback?.({ ok: true, code });
    } catch (err) {
      callback?.({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not create room. Please try again.",
      });
    }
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

    if (this.hostRoom?.code === cleaned && this.connected) {
      this.broadcastRoomState();
      callback?.({ ok: true });
      return;
    }

    this.resetRoomState();

    try {
      const client = await this.ensureConnected();
      this.guestRoomCode = cleaned;

      await new Promise<void>((resolve, reject) => {
        client.subscribe(
          [
            `${topicBase(cleaned)}/state`,
            `${topicBase(cleaned)}/ack/${this.clientId}`,
          ],
          { qos: 1 },
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      const ackResult = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const timeout = setTimeout(() => {
          this.pendingJoinAck = null;
          resolve({
            ok: false,
            error: "Room not found or host is offline. Check the code and try again.",
          });
        }, 6500);

        this.pendingJoinAck = (res) => {
          clearTimeout(timeout);
          resolve(res);
        };

        this.publishToHost(cleaned, {
          fromId: this.clientId,
          type: "room:join",
          payload: {
            code: cleaned,
            nickname: payload.nickname,
            streak: payload.streak,
          },
        });
      });

      if (!ackResult.ok) {
        this.resetRoomState();
      }
      callback?.(ackResult);
    } catch (err) {
      this.resetRoomState();
      callback?.({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not join room. Please try again.",
      });
    }
  }

  private getRoom(code: string): void {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;

    if (this.hostRoom?.code === cleaned) {
      this.broadcastRoomState();
      return;
    }

    if (this.guestRoomCode === cleaned) {
      if (this.lastRoomState?.code === cleaned) {
        this.dispatch("room:state", this.lastRoomState);
      }
      this.publishToHost(cleaned, {
        fromId: this.clientId,
        type: "room:get",
      });
      return;
    }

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
      const host = this.hostRoom.players.find((p) => p.id === this.clientId);
      if (host) {
        host.ready = payload.ready;
        this.broadcastRoomState();
      }
      return;
    }

    if (this.guestRoomCode) {
      this.publishToHost(this.guestRoomCode, {
        fromId: this.clientId,
        type: "player:ready",
        payload,
      });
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
      this.client?.publish(
        `${topicBase(this.hostRoom.code)}/state`,
        JSON.stringify({
          type: "leaderboard:update",
          entries: leaderboard,
        } satisfies HostToGuestMessage),
        { qos: 0 }
      );
    }

    this.broadcastRoomState();
    setTimeout(() => {
      if (this.hostRoom?.status === "finished") {
        this.broadcastRoomState();
      }
    }, 400);
  }

  private handleRematch(): void {
    if (this.hostRoom) {
      this.resetHostRoomToLobby();
      return;
    }
    if (this.guestRoomCode) {
      this.publishToHost(this.guestRoomCode, {
        fromId: this.clientId,
        type: "match:rematch",
      });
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
      const host = this.hostRoom.players.find((p) => p.id === this.clientId);
      if (!host) return;

      host.hussMeter = Math.max(0, Math.min(100, payload.hussMeter));
      host.totalScore = Math.max(0, Math.round(payload.totalScore));
      host.peakHuss = Math.max(host.peakHuss, Math.round(host.hussMeter));
      host.audioIntensity = Math.max(0, Math.min(1, payload.audioIntensity));
      host.motionIntensity = Math.max(0, Math.min(1, payload.motionIntensity));

      this.scheduleBroadcast();
      return;
    }

    if (this.guestRoomCode) {
      this.publishToHost(this.guestRoomCode, {
        fromId: this.clientId,
        type: "huss:telemetry",
        payload,
      });
    }
  }

  private handleVideoFrame(payload: { code: string; frame: string }): void {
    if (!payload?.code || typeof payload.frame !== "string") return;
    if (payload.frame.length > 65_000) return;

    if (this.hostRoom) {
      this.client?.publish(
        `${topicBase(this.hostRoom.code)}/state`,
        JSON.stringify({
          type: "video:frame",
          playerId: this.clientId,
          frame: payload.frame,
        } satisfies HostToGuestMessage),
        { qos: 0 }
      );
      return;
    }

    if (this.guestRoomCode) {
      this.publishToHost(this.guestRoomCode, {
        fromId: this.clientId,
        type: "video:frame",
        payload,
      });
    }
  }
}
