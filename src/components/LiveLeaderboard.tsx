"use client";

import { useEffect, useState } from "react";
import { CompactLeaderboard } from "@/components/CompactLeaderboard";
import { getSocket } from "@/lib/socket/client";
import type { LeaderboardEntry } from "@/types/game";

export function LiveLeaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    const socket = getSocket();

    const handleUpdate = (nextEntries: LeaderboardEntry[]) => {
      setEntries(nextEntries);
    };

    socket.on("leaderboard:update", handleUpdate);
    socket.emit("leaderboard:get");

    return () => {
      socket.off("leaderboard:update", handleUpdate);
    };
  }, []);

  return <CompactLeaderboard entries={entries} />;
}
