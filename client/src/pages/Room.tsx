import { useEffect, useMemo, useState } from "react";
import { getAiKey } from "../lib/aiKey";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import Shell from "../components/Shell";
import GuessInput from "../components/GuessInput";
import GuessList from "../components/GuessList";
import Thermometer from "../components/Thermometer";
import RaceTrack from "../components/RaceTrack";
import Confetti from "../components/Confetti";
import { cachedRoom, getSocket, request, type RoomState, type RoundEnd } from "../lib/socket";
import type { Guess } from "../lib/heat";

function useCountdown(endsAt?: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, (endsAt ?? 0) - now);
  return `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
}

function SecretReveal({ word }: { word: string }) {
  return (
    <div className="flex justify-center gap-1.5">
      {word.split("").map((ch, i) => (
        <motion.span
          key={i}
          initial={{ rotateX: 90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          transition={{ delay: 0.15 + i * 0.08, type: "spring", stiffness: 200, damping: 16 }}
          className="grid h-14 w-11 place-items-center rounded-xl bg-gradient-to-b from-sun to-ember text-3xl font-extrabold uppercase text-ink shadow-lg shadow-ember/30 md:h-16 md:w-13"
        >
          {ch}
        </motion.span>
      ))}
    </div>
  );
}

export default function Room() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const socket = getSocket();
  const [room, setRoom] = useState<RoomState | null>(() => cachedRoom(code));
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [last, setLast] = useState<Guess | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [end, setEnd] = useState<RoundEnd | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [confetti, setConfetti] = useState(0);
  const [needsName, setNeedsName] = useState(false);
  const [name, setName] = useState(() => localStorage.getItem("nw:name") ?? "");
  const me = socket.id ?? null;
  const countdown = useCountdown(room?.endsAt);

  useEffect(() => {
    const toast = (text: string) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, text }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
    };
    const onState = (s: RoomState) => setRoom(s);
    const onStart = () => {
      setGuesses([]);
      setLast(null);
      setHint(null);
      setEnd(null);
    };
    const onSolved = (p: { id: string; name: string; guesses: number }) => {
      if (p.id === socket.id) setConfetti((c) => c + 1);
      toast(`${p.name} found it in ${p.guesses} guesses`);
    };
    const onEnd = (e: RoundEnd) => {
      setEnd(e);
      if (e.winner?.id === socket.id) setConfetti((c) => c + 1);
    };
    const onExplain = (x: { secret: string; text: string }) =>
      setEnd((e) => (e && e.secret === x.secret ? { ...e, explanation: x.text } : e));

    socket.on("room:state", onState);
    socket.on("round:start", onStart);
    socket.on("player:solved", onSolved);
    socket.on("round:end", onEnd);
    socket.on("round:explanation", onExplain);
    // A refresh or shared link lands here without a room: ask for a name and join.
    const t = setTimeout(() => setNeedsName(!cachedRoom(code)), 400);
    return () => {
      clearTimeout(t);
      socket.off("room:state", onState);
      socket.off("round:start", onStart);
      socket.off("player:solved", onSolved);
      socket.off("round:end", onEnd);
      socket.off("round:explanation", onExplain);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  async function joinHere() {
    localStorage.setItem("nw:name", name.trim());
    const res = await request<{ ok: boolean; error?: string }>("room:join", { name, code, aiKey: getAiKey() || undefined });
    if (res.ok) setNeedsName(false);
    else navigate("/");
  }

  async function guess(word: string): Promise<string | null> {
    const res = await request<Guess & { ok: boolean; error?: string; repeat?: boolean }>("guess", { word });
    if (!res.ok) return res.error ?? "Could not score that word.";
    if (res.repeat) return `You already tried "${res.word}".`;
    const g = { ...res, order: guesses.length + 1 };
    setGuesses((gs) => [...gs, g]);
    setLast(g);
    return null;
  }

  async function takeHint() {
    const res = await request<{ ok: boolean; word?: string }>("hint");
    if (res.ok && res.word) setHint(res.word);
  }

  const best = useMemo(() => guesses.reduce((m, g) => Math.max(m, g.temperature), 0), [guesses]);
  const meP = room?.players.find((p) => p.id === me);
  const isHost = Boolean(meP?.isHost);
  const leaderboard = [...(room?.players ?? [])].sort((a, b) => b.score - a.score);

  if (needsName && !room) {
    return (
      <Shell>
        <div className="mx-auto mt-20 max-w-sm space-y-3 rounded-3xl border border-line bg-panel/70 p-6">
          <h2 className="text-2xl font-bold">Join room {code}</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-xl border border-line bg-ink px-4 py-3 outline-none focus:border-ice/60"
          />
          <button onClick={joinHere} disabled={!name.trim()} className="w-full rounded-xl bg-ember py-3 font-bold text-ink disabled:opacity-40">
            Join
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell
      right={
        <>
          <span className="font-mono tracking-[0.3em] text-white">{code}</span>
          {room && room.state !== "lobby" && (
            <span>
              Round {room.round}/{room.totalRounds}
            </span>
          )}
          <button
            onClick={() => {
              socket.emit("room:leave");
              navigate("/");
            }}
            className="hover:text-ember"
          >
            Leave
          </button>
        </>
      }
    >
      <Confetti fire={confetti} />
      <div className="fixed bottom-6 right-6 z-40 space-y-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className="rounded-xl border border-sun/40 bg-panel px-4 py-3 text-sm shadow-xl"
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {room?.state === "lobby" && (
          <motion.section key="lobby" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="mx-auto mt-10 max-w-2xl text-center">
            <p className="text-sm uppercase tracking-[0.3em] text-frost/50">Room code</p>
            <button
              onClick={() => navigator.clipboard?.writeText(window.location.href)}
              title="Copy invite link"
              className="mt-2 font-mono text-7xl font-semibold tracking-[0.25em] heat-text"
            >
              {room.code}
            </button>
            <p className="mt-2 text-frost/50">Share the code or click it to copy an invite link.</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <AnimatePresence>
                {room.players.map((p, i) => (
                  <motion.div
                    key={p.id}
                    initial={{ scale: 0, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 18, delay: i * 0.05 }}
                    className="flex items-center gap-2 rounded-full border border-line bg-panel px-4 py-2"
                  >
                    <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />
                    <span className="font-semibold">{p.name}</span>
                    {p.isHost && <span className="text-xs text-sun">host</span>}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="mt-10">
              {isHost ? (
                <button onClick={() => socket.emit("game:start")} className="rounded-2xl bg-ember px-8 py-4 text-lg font-bold text-ink transition hover:brightness-110 active:scale-[0.97]">
                  Start {room.totalRounds} round{room.totalRounds > 1 ? "s" : ""}
                </button>
              ) : (
                <p className="animate-pulse text-frost/60">Waiting for the host to start...</p>
              )}
            </div>
            <div className="mt-14 grid gap-4 text-left sm:grid-cols-3">
              {[
                ["Guess anything", "Type any single word. The closer its meaning to the secret, the hotter it gets."],
                ["Read the heat", "Rank #1 is the closest word in the vocabulary. Climb toward it."],
                ["Beat the room", "Fewer guesses and a faster finish score more. First to find it gets +250."],
              ].map(([t, d], i) => (
                <motion.div
                  key={t}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.08 }}
                  className="rounded-2xl border border-line bg-panel/50 p-5"
                >
                  <span className="font-mono text-xs text-ember">0{i + 1}</span>
                  <h3 className="mt-1 font-bold">{t}</h3>
                  <p className="mt-1 text-sm text-frost/60">{d}</p>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {room?.state === "playing" && (
          <motion.section key={`play-${room.round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-6">
              {meP?.solved ? (
                <div className="rounded-2xl border border-sun/40 bg-sun/10 p-5 text-lg">
                  You found it in {meP.guesses} guesses. Watch the others race to finish.
                </div>
              ) : (
                <GuessInput onGuess={guess} onHint={takeHint} hint={hint} />
              )}
              <GuessList guesses={guesses} last={last} />
            </div>
            <aside className="space-y-6">
              <div className="flex items-center justify-between rounded-2xl border border-line bg-panel/70 px-5 py-4">
                <span className="text-sm uppercase tracking-[0.2em] text-frost/50">Time left</span>
                <span className="font-mono text-2xl">{countdown}</span>
              </div>
              <div className="flex justify-center rounded-2xl border border-line bg-panel/40 py-6">
                <Thermometer value={best} />
              </div>
              <div className="rounded-2xl border border-line bg-panel/40 p-5">
                <p className="mb-3 text-xs uppercase tracking-[0.2em] text-frost/50">The race</p>
                <RaceTrack players={room.players} me={me} />
              </div>
            </aside>
          </motion.section>
        )}

        {(room?.state === "roundEnd" || room?.state === "finished") && end && (
          <motion.section key="end" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-auto mt-8 max-w-3xl">
            <p className="text-center text-sm uppercase tracking-[0.3em] text-frost/50">The word was</p>
            <div className="mt-4">
              <SecretReveal word={end.secret} />
            </div>
            <p className="mt-6 text-center text-lg text-frost/70">
              {end.winner ? (
                <>
                  <b className="text-sun">{end.winner.name}</b> got there first.
                </>
              ) : (
                "Nobody found it this time."
              )}
            </p>
            <AnimatePresence>
              {end.explanation && (
                <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-3 max-w-xl text-center italic text-frost/60">
                  {end.explanation}
                </motion.p>
              )}
            </AnimatePresence>
            <div className="mt-8">
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-frost/50">Its closest neighbours</p>
              <div className="flex flex-wrap gap-2">
                {end.neighbours.map((w, i) => (
                  <motion.span
                    key={w}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.6 + i * 0.05 }}
                    className="rounded-full border border-line bg-panel px-3 py-1 text-sm"
                  >
                    <span className="mr-1 font-mono text-xs text-frost/40">#{i + 1}</span>
                    {w}
                  </motion.span>
                ))}
              </div>
            </div>
            <div className="mt-8 rounded-3xl border border-line bg-panel/60 p-5">
              <p className="mb-3 text-xs uppercase tracking-[0.2em] text-frost/50">{room.state === "finished" ? "Final standings" : "Scores"}</p>
              <ol className="space-y-2">
                {leaderboard.map((p, i) => {
                  const gain = end.gains.find((g) => g.id === p.id)?.gained ?? 0;
                  return (
                    <motion.li key={p.id} layout className="flex items-center justify-between rounded-xl bg-ink/60 px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className="w-5 font-mono text-frost/40">{i + 1}</span>
                        <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />
                        <span className="font-semibold">{p.name}</span>
                      </span>
                      <span className="font-mono">
                        <span className="mr-3 text-xs text-sun">+{gain}</span>
                        {p.score}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
            </div>
            <div className="mt-8 text-center">
              {isHost ? (
                <button onClick={() => socket.emit("game:start")} className="rounded-2xl bg-ember px-8 py-4 text-lg font-bold text-ink transition hover:brightness-110 active:scale-[0.97]">
                  {room.state === "finished" ? "Play again" : "Next round"}
                </button>
              ) : (
                <p className="text-frost/60">The host starts the next round.</p>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </Shell>
  );
}
