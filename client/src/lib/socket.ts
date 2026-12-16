import { io, Socket } from "socket.io-client";

export type Player = {
  id: string;
  name: string;
  color: string;
  score: number;
  best: number;
  bestRank: number | null;
  guesses: number;
  solved: boolean;
  isHost: boolean;
};

export type RoomState = {
  code: string;
  state: "lobby" | "playing" | "roundEnd" | "finished";
  round: number;
  totalRounds: number;
  endsAt?: number;
  players: Player[];
};

export type RoundEnd = {
  secret: string;
  winner: { id: string; name: string } | null;
  neighbours: string[];
  gains: { id: string; gained: number }[];
  explanation: string | null;
  final: boolean;
};

let socket: Socket | null = null;
let lastRoomState: RoomState | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ autoConnect: true, transports: ["websocket", "polling"] });
    // Remember the latest room snapshot so a page that mounts late never misses it.
    socket.on("room:state", (s: RoomState) => (lastRoomState = s));
  }
  return socket;
}

export function cachedRoom(code: string): RoomState | null {
  return lastRoomState?.code === code ? lastRoomState : null;
}

/** Emits an event and resolves with the server's acknowledgement. */
export function request<T>(event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => getSocket().emit(event, payload, (res: T) => resolve(res)));
}
