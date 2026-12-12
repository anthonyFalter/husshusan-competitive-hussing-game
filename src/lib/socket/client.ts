"use client";

import { io, type Socket } from "socket.io-client";
import { publicEnv } from "@/lib/env";

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(publicEnv.socketUrl, {
      autoConnect: true,
      transports: ["websocket", "polling"],
    });
  }
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
