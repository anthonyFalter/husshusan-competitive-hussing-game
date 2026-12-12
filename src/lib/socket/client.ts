"use client";

import { io, type Socket } from "socket.io-client";
import { publicEnv } from "@/lib/env";
import { MqttSocketClient } from "@/lib/multiplayer/mqttClient";

type EventHandler = (...args: any[]) => void;

export interface MultiplayerClient {
  readonly id: string | undefined;
  readonly connected: boolean;
  on(event: string, handler: EventHandler): this;
  off(event: string, handler?: EventHandler): this;
  emit(event: string, ...args: any[]): this;
  disconnect(): void;
}

function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
  );
}

class UnifiedMultiplayerClient implements MultiplayerClient {
  private socket: Socket | null = null;
  private peer: MqttSocketClient | null = null;
  private listeners = new Map<string, Set<EventHandler>>();
  private pendingEmits: Array<{ event: string; args: any[] }> = [];
  private socketAttemptFailed = false;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window === "undefined") return;

    const explicitUrl = publicEnv.explicitSocketUrl.trim();
    const shouldTrySocket =
      Boolean(explicitUrl) || isLocalHostname(window.location.hostname);

    if (!shouldTrySocket) {
      this.activatePeer();
      return;
    }

    const url = explicitUrl || window.location.origin;
    const socket = io(url, {
      autoConnect: true,
      transports: ["websocket", "polling"],
      timeout: 2500,
      reconnectionAttempts: 2,
    });
    this.socket = socket;

    socket.on("connect", () => {
      if (this.fallbackTimer) {
        clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      this.flushPendingToSocket();
      this.dispatchLocal("connect");
    });

    socket.on("room:state", (state) => this.dispatchLocal("room:state", state));
    socket.on("room:error", (err) => this.dispatchLocal("room:error", err));
    socket.on("leaderboard:update", (entries) =>
      this.dispatchLocal("leaderboard:update", entries)
    );
    socket.on("video:frame", (payload) =>
      this.dispatchLocal("video:frame", payload)
    );

    let connectErrors = 0;
    socket.on("connect_error", () => {
      connectErrors += 1;
      if (connectErrors >= 2 && !socket.connected && !this.socketAttemptFailed) {
        this.switchToPeerFallback();
      }
    });

    this.fallbackTimer = setTimeout(() => {
      if (!socket.connected && !this.socketAttemptFailed) {
        this.switchToPeerFallback();
      }
    }, 3000);
  }

  get id(): string | undefined {
    if (this.peer) return this.peer.id;
    return this.socket?.id;
  }

  get connected(): boolean {
    if (this.peer) return this.peer.connected;
    return this.socket?.connected ?? false;
  }

  private switchToPeerFallback(): void {
    this.socketAttemptFailed = true;
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.activatePeer();
  }

  private activatePeer(): void {
    if (this.peer) return;
    const peer = new MqttSocketClient();
    this.peer = peer;

    peer.on("connect", () => this.dispatchLocal("connect"));
    peer.on("room:state", (state) => this.dispatchLocal("room:state", state));
    peer.on("room:error", (err) => this.dispatchLocal("room:error", err));
    peer.on("leaderboard:update", (entries) =>
      this.dispatchLocal("leaderboard:update", entries)
    );
    peer.on("video:frame", (payload) =>
      this.dispatchLocal("video:frame", payload)
    );

    const queued = this.pendingEmits.splice(0, this.pendingEmits.length);
    for (const item of queued) {
      peer.emit(item.event, ...item.args);
    }
  }

  private flushPendingToSocket(): void {
    if (!this.socket?.connected) return;
    const queued = this.pendingEmits.splice(0, this.pendingEmits.length);
    for (const item of queued) {
      this.socket.emit(item.event, ...item.args);
    }
  }

  private dispatchLocal(event: string, ...args: any[]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      handler(...args);
    }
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

  emit(event: string, ...args: any[]): this {
    if (this.peer) {
      this.peer.emit(event, ...args);
      return this;
    }
    if (this.socket?.connected) {
      this.socket.emit(event, ...args);
      return this;
    }
    this.pendingEmits.push({ event, args });
    return this;
  }

  disconnect(): void {
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.socket?.disconnect();
    this.socket = null;
    this.peer?.disconnect();
    this.peer = null;
    this.pendingEmits = [];
  }
}

let clientInstance: UnifiedMultiplayerClient | null = null;

export function getSocket(): MultiplayerClient {
  if (!clientInstance) {
    clientInstance = new UnifiedMultiplayerClient();
  }
  return clientInstance;
}

export function disconnectSocket(): void {
  if (clientInstance) {
    clientInstance.disconnect();
    clientInstance = null;
  }
}
