import { z } from "zod";
import { Match } from "../models/index.js";
import { explainRound } from "../ai/claude.js";
import { readKey } from "../ai/userKey.js";

const ROUND_MS = Number(process.env.ROUND_SECONDS || 180) * 1000;
const FIRST_BONUS = 250;
const COLORS = ["#ff6b2c", "#5ee7ff", "#ffd23f", "#b46bff", "#3ddc97", "#ff4f9a", "#7aa2ff", "#f2f2f2"];
const nameSchema = z.string().trim().min(1).max(16);
const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z]{4}$/);

export function pointsFor({ solved, guesses, elapsedMs, bestTemp }) {
  if (!solved) return Math.round((bestTemp || 0) * 3);
  const efficiency = Math.max(200, 1000 - (guesses - 1) * 20);
  const speed = Math.round(Math.max(0, 1 - elapsedMs / ROUND_MS) * 300);
  return efficiency + speed;
}

function makeCode(rooms) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  } while (rooms.has(code));
  return code;
}

export function registerRooms(io, semantics) {
  const rooms = new Map();

  const publicPlayers = (room) =>
    [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      score: p.score,
      best: p.best,
      bestRank: p.bestRank,
      guesses: p.guesses.length,
      solved: p.solved,
      isHost: p.id === room.hostId,
    }));

  const broadcast = (room) =>
    io.to(room.code).emit("room:state", {
      code: room.code,
      state: room.state,
      round: room.roundNo,
      totalRounds: room.totalRounds,
      endsAt: room.endsAt,
      players: publicPlayers(room),
    });

  async function endRound(room) {
    if (room.state !== "playing") return;
    clearTimeout(room.timer);
    room.state = "roundEnd";
    const now = Date.now();
    const players = [...room.players.values()];
    for (const p of players) {
      const gained = pointsFor({
        solved: p.solved,
        guesses: p.guesses.length,
        elapsedMs: (p.solvedAt ?? now) - room.startedAt,
        bestTemp: p.best,
      });
      p.lastGain = gained;
      p.score += gained;
    }
    const winner = players.filter((p) => p.solved).sort((a, b) => a.solvedAt - b.solvedAt)[0];
    if (winner) {
      // First to find the word gets a bonus on top of the efficiency and speed points.
      winner.lastGain += FIRST_BONUS;
      winner.score += FIRST_BONUS;
    }
    const closest = players
      .flatMap((p) => p.guesses)
      .filter((g) => !g.exact)
      .sort((a, b) => b.temperature - a.temperature)
      .slice(0, 3)
      .map((g) => g.word);
    room.history.push({
      secret: room.round.secret,
      winner: winner?.name ?? null,
      winnerGuesses: winner?.guesses.length ?? null,
      totalGuesses: players.reduce((s, p) => s + p.guesses.length, 0),
      durationMs: now - room.startedAt,
    });
    const payload = {
      secret: room.round.secret,
      winner: winner ? { id: winner.id, name: winner.name } : null,
      neighbours: room.round.scored.slice(1, 11).map((s) => s.word),
      gains: players.map((p) => ({ id: p.id, gained: p.lastGain })),
      explanation: null,
      final: room.roundNo >= room.totalRounds,
    };
    io.to(room.code).emit("round:end", payload);
    broadcast(room);
    // The optional Claude note arrives a moment later so the results screen never waits on it.
    // A player's own key pays for it: the host's first, otherwise anyone's in the room.
    const aiKey = room.players.get(room.hostId)?.aiKey ?? players.find((p) => p.aiKey)?.aiKey ?? null;
    explainRound(room.round.secret, closest, aiKey).then((text) => {
      if (text) io.to(room.code).emit("round:explanation", { secret: room.round.secret, text });
    });
    if (payload.final) {
      room.state = "finished";
      broadcast(room);
      Match.create({
        code: room.code,
        players: players.map((p) => ({ name: p.name, color: p.color, score: p.score })),
        rounds: room.history,
        finishedAt: new Date(),
      }).catch((e) => console.warn("[db] could not save match:", e.message));
    }
  }

  function startRound(room) {
    room.roundNo += 1;
    const secret = semantics.randomSecret(room.history.map((h) => h.secret));
    room.round = semantics.prepareRound(secret);
    room.state = "playing";
    room.startedAt = Date.now();
    room.endsAt = room.startedAt + ROUND_MS;
    for (const p of room.players.values()) {
      Object.assign(p, { guesses: [], best: 0, bestRank: null, solved: false, solvedAt: null, hints: 0 });
    }
    clearTimeout(room.timer);
    room.timer = setTimeout(() => endRound(room), ROUND_MS);
    io.to(room.code).emit("round:start", { round: room.roundNo, endsAt: room.endsAt });
    broadcast(room);
  }

  function leave(socket) {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    socket.leave(code);
    socket.data.room = null;
    if (room.players.size === 0) {
      clearTimeout(room.timer);
      rooms.delete(code);
      return;
    }
    if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
    if (room.state === "playing" && [...room.players.values()].every((p) => p.solved)) endRound(room);
    broadcast(room);
  }

  function addPlayer(room, socket, name) {
    const used = new Set([...room.players.values()].map((p) => p.color));
    const player = {
      id: socket.id,
      name,
      color: COLORS.find((c) => !used.has(c)) ?? COLORS[0],
      score: 0,
      guesses: [],
      best: 0,
      bestRank: null,
      solved: false,
    };
    room.players.set(socket.id, player);
    socket.join(room.code);
    socket.data.room = room.code;
    return player;
  }

  io.on("connection", (socket) => {
    socket.on("room:create", (data, ack) => {
      const name = nameSchema.safeParse(data?.name);
      if (!name.success) return ack?.({ ok: false, error: "Pick a name (1-16 characters)." });
      leave(socket);
      const room = {
        code: makeCode(rooms),
        hostId: socket.id,
        players: new Map(),
        state: "lobby",
        roundNo: 0,
        totalRounds: Math.min(5, Math.max(1, Number(data?.rounds) || 3)),
        history: [],
      };
      rooms.set(room.code, room);
      const me = addPlayer(room, socket, name.data);
      me.aiKey = readKey(data?.aiKey);
      ack?.({ ok: true, code: room.code, me: me.id });
      broadcast(room);
    });

    socket.on("room:join", (data, ack) => {
      const name = nameSchema.safeParse(data?.name);
      const code = codeSchema.safeParse(data?.code);
      if (!name.success || !code.success) return ack?.({ ok: false, error: "Check your name and the 4-letter room code." });
      const room = rooms.get(code.data);
      if (!room) return ack?.({ ok: false, error: "No room with that code." });
      if (room.players.size >= 8) return ack?.({ ok: false, error: "That room is full." });
      leave(socket);
      const me = addPlayer(room, socket, name.data);
      me.aiKey = readKey(data?.aiKey);
      ack?.({ ok: true, code: room.code, me: me.id });
      broadcast(room);
    });

    // A player added, changed or removed their own Anthropic key.
    socket.on("ai:key", (key) => {
      const player = rooms.get(socket.data.room)?.players.get(socket.id);
      if (player) player.aiKey = readKey(key);
    });

    socket.on("game:start", () => {
      const room = rooms.get(socket.data.room);
      if (!room || room.hostId !== socket.id) return;
      if (room.state === "finished") {
        room.roundNo = 0;
        room.history = [];
        for (const p of room.players.values()) p.score = 0;
      }
      if (room.state === "lobby" || room.state === "roundEnd" || room.state === "finished") startRound(room);
    });

    socket.on("guess", async (data, ack) => {
      const room = rooms.get(socket.data.room);
      const player = room?.players.get(socket.id);
      if (!room || !player || room.state !== "playing" || player.solved) return ack?.({ ok: false });
      const result = await semantics.score(room.round, data?.word);
      if (!result.ok) return ack?.(result);
      if (player.guesses.some((g) => g.word === result.word)) return ack?.({ ...result, repeat: true });
      player.guesses.push(result);
      if (result.temperature > player.best) player.best = result.temperature;
      if (result.rank !== null && (player.bestRank === null || result.rank < player.bestRank)) player.bestRank = result.rank;
      if (result.exact) {
        player.solved = true;
        player.solvedAt = Date.now();
        io.to(room.code).emit("player:solved", { id: player.id, name: player.name, guesses: player.guesses.length });
      }
      ack?.(result);
      broadcast(room);
      if ([...room.players.values()].every((p) => p.solved)) endRound(room);
    });

    socket.on("hint", (_data, ack) => {
      const room = rooms.get(socket.data.room);
      const player = room?.players.get(socket.id);
      if (!room || !player || room.state !== "playing" || player.solved) return ack?.({ ok: false });
      player.hints += 1;
      player.score -= 50;
      ack?.({ ok: true, word: semantics.hint(room.round, player.bestRank) });
      broadcast(room);
    });

    socket.on("room:leave", () => leave(socket));
    socket.on("disconnect", () => leave(socket));
  });

  return { rooms };
}
